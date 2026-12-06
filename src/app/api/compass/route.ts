import { and, asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import {
  beliefRecords,
  beliefRevisions,
  customReflectionPrompts,
  decisionRecords,
  journalEntries,
  personalityObservations,
  thinkingExercises,
} from "@/db/schema";
import { requireCurrentUser } from "@/server/auth/session";
import { getAiRuntimeStatus, getGeminiClient } from "@/server/ai/config";
import { handleApiError, jsonOk } from "@/server/http/response";
import { awardXp } from "@/server/rpg/engine";
import { newId, nowIso } from "@/server/shared/utils";

const compassPostSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("journal"),
    category: z.string().min(2).max(80),
    promptText: z.string().max(400).default(""),
    title: z.string().min(2).max(160),
    content: z.string().min(4).max(20_000),
    moodTag: z.string().max(40).default("reflective"),
    excludeFromAiAnalysis: z.boolean().default(false),
  }),
  z.object({
    kind: z.literal("prompt"),
    category: z.string().min(2).max(80),
    question: z.string().min(5).max(400),
  }),
  z.object({
    kind: z.literal("belief"),
    statement: z.string().min(4).max(400),
    origin: z.string().max(300).default(""),
    confidence: z.number().int().min(0).max(100).default(70),
    supportingEvidence: z.string().max(1500).default(""),
    challengingEvidence: z.string().max(1500).default(""),
    changeMindCriteria: z.string().max(600).default(""),
  }),
  z.object({
    kind: z.literal("decision"),
    title: z.string().min(3).max(160),
    actualProblem: z.string().min(4).max(1000),
    choices: z.array(z.string().max(200)).max(8).default([]),
    prioritiesConstraints: z.string().max(800).default(""),
    benefitsRisks: z.string().max(1200).default(""),
    shortVsLongTerm: z.string().max(800).default(""),
    blindSpots: z.string().max(800).default(""),
    missingInfo: z.string().max(800).default(""),
    preferredChoice: z.string().max(300).default(""),
    finalDecision: z.string().max(400).default(""),
    expectedOutcome: z.string().max(800).default(""),
    revisitAt: z.string().max(40).nullable().optional(),
  }),
  z.object({
    kind: z.literal("observation"),
    dimension: z.string().min(2).max(80),
    sourceKind: z.enum(["user_stated", "repeated_observation", "lyra_hypothesis"]).default("user_stated"),
    statement: z.string().min(4).max(500),
    evidenceSummary: z.string().max(600).default(""),
  }),
  z.object({
    kind: z.literal("thinking_exercise"),
    exerciseType: z.enum(["first_principles", "socratic", "dilemma", "debate", "scenario"]),
    mindMode: z.enum(["explore", "challenge", "reflect"]).default("challenge"),
    prompt: z.string().min(5).max(800),
    userReasoning: z.string().min(10).max(4000),
  }),
]);

const compassPatchSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("revise_belief"),
    id: z.string().min(3),
    statement: z.string().min(4).max(400),
    confidence: z.number().int().min(0).max(100),
    challengingEvidence: z.string().max(1500).optional(),
    revisionNote: z.string().min(3).max(400),
    currentStatus: z.enum(["active", "revised", "released"]).optional(),
  }),
  z.object({
    kind: z.literal("review_decision"),
    id: z.string().min(3),
    finalDecision: z.string().max(400).optional(),
    actualOutcome: z.string().max(1200),
    status: z.enum(["deliberating", "decided", "reviewed"]).default("reviewed"),
  }),
  z.object({
    kind: z.literal("update_observation"),
    id: z.string().min(3),
    statement: z.string().min(4).max(500).optional(),
    userStatus: z.enum(["accepted", "edited", "rejected"]),
  }),
  z.object({
    kind: z.literal("archive_prompt"),
    id: z.string().min(3),
    isArchived: z.boolean(),
  }),
  z.object({
    kind: z.literal("revise_exercise"),
    id: z.string().min(3),
    revisedReasoning: z.string().min(4).max(4000),
    takeaway: z.string().max(800).default(""),
  }),
]);

export async function GET() {
  try {
    const user = await requireCurrentUser();
    const db = getDb();
    const [journals, prompts, beliefs, revisions, decisions, observations, exercises] =
      await Promise.all([
        db.select().from(journalEntries).where(eq(journalEntries.userId, user.id)).orderBy(desc(journalEntries.createdAt)),
        db.select().from(customReflectionPrompts).where(eq(customReflectionPrompts.userId, user.id)).orderBy(asc(customReflectionPrompts.sortOrder)),
        db.select().from(beliefRecords).where(eq(beliefRecords.userId, user.id)).orderBy(desc(beliefRecords.updatedAt)),
        db.select().from(beliefRevisions).where(eq(beliefRevisions.userId, user.id)).orderBy(desc(beliefRevisions.createdAt)),
        db.select().from(decisionRecords).where(eq(decisionRecords.userId, user.id)).orderBy(desc(decisionRecords.updatedAt)),
        db.select().from(personalityObservations).where(eq(personalityObservations.userId, user.id)).orderBy(desc(personalityObservations.updatedAt)),
        db.select().from(thinkingExercises).where(eq(thinkingExercises.userId, user.id)).orderBy(desc(thinkingExercises.createdAt)),
      ]);

    // Build chronological self-evolution timeline from real persisted records
    const timeline = [
      ...revisions.map((r) => ({
        id: r.id,
        kind: "belief_evolution" as const,
        title: `Belief revised: "${r.previousStatement}"`,
        detail: `Confidence was ${r.previousConfidence}%. Note: ${r.revisionNote}`,
        date: r.createdAt,
      })),
      ...decisions
        .filter((d) => d.status === "decided" || d.status === "reviewed")
        .map((d) => ({
          id: d.id,
          kind: "decision_milestone" as const,
          title: `Decision (${d.status}): ${d.title}`,
          detail: d.actualOutcome || d.finalDecision || d.preferredChoice,
          date: d.updatedAt,
        })),
      ...journals
        .filter((j) => !j.excludeFromAiAnalysis)
        .slice(0, 12)
        .map((j) => ({
          id: j.id,
          kind: "reflection" as const,
          title: `${j.category}: ${j.title}`,
          detail: j.content.slice(0, 160),
          date: j.createdAt,
        })),
    ].sort((a, b) => b.date.localeCompare(a.date));

    return jsonOk({
      journals,
      prompts,
      beliefs,
      revisions,
      decisions,
      observations,
      exercises,
      timeline,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireCurrentUser();
    const body = compassPostSchema.parse(await req.json());
    const db = getDb();
    const now = nowIso();

    if (body.kind === "journal") {
      const id = newId("jrn");
      await db.insert(journalEntries).values({
        id,
        userId: user.id,
        category: body.category.trim(),
        promptText: body.promptText.trim(),
        title: body.title.trim(),
        content: body.content.trim(),
        moodTag: body.moodTag,
        excludeFromAiAnalysis: body.excludeFromAiAnalysis,
        createdAt: now,
        updatedAt: now,
      });
      await awardXp({
        userId: user.id,
        skillSlug: "communication",
        baseAmount: 30,
        sourceType: "reflection_journal",
        sourceId: id,
        verificationType: "verified",
        reason: `Wrote self-discovery reflection: ${body.title}`,
        idempotencyKey: `journal_${id}`,
      });
      return jsonOk({ id }, 201);
    }

    if (body.kind === "prompt") {
      const id = newId("prm");
      await db.insert(customReflectionPrompts).values({
        id,
        userId: user.id,
        category: body.category.trim(),
        question: body.question.trim(),
        sortOrder: 99,
        isArchived: false,
        createdAt: now,
      });
      return jsonOk({ id }, 201);
    }

    if (body.kind === "belief") {
      const id = newId("blf");
      await db.insert(beliefRecords).values({
        id,
        userId: user.id,
        statement: body.statement.trim(),
        origin: body.origin.trim(),
        confidence: body.confidence,
        supportingEvidence: body.supportingEvidence.trim(),
        challengingEvidence: body.challengingEvidence.trim(),
        changeMindCriteria: body.changeMindCriteria.trim(),
        currentStatus: "active",
        createdAt: now,
        updatedAt: now,
      });
      await awardXp({
        userId: user.id,
        skillSlug: "intelligence",
        baseAmount: 35,
        sourceType: "belief_lab",
        sourceId: id,
        verificationType: "verified",
        reason: "Examined a belief in the Belief Laboratory",
        idempotencyKey: `belief_${id}`,
      });
      return jsonOk({ id }, 201);
    }

    if (body.kind === "decision") {
      const id = newId("dec");
      await db.insert(decisionRecords).values({
        id,
        userId: user.id,
        title: body.title.trim(),
        actualProblem: body.actualProblem.trim(),
        choicesJson: JSON.stringify(body.choices),
        prioritiesConstraints: body.prioritiesConstraints.trim(),
        benefitsRisks: body.benefitsRisks.trim(),
        shortVsLongTerm: body.shortVsLongTerm.trim(),
        blindSpots: body.blindSpots.trim(),
        missingInfo: body.missingInfo.trim(),
        preferredChoice: body.preferredChoice.trim(),
        finalDecision: body.finalDecision.trim(),
        expectedOutcome: body.expectedOutcome.trim(),
        actualOutcome: "",
        revisitAt: body.revisitAt ?? null,
        status: body.finalDecision.trim() ? "decided" : "deliberating",
        createdAt: now,
        updatedAt: now,
      });
      return jsonOk({ id }, 201);
    }

    if (body.kind === "observation") {
      const id = newId("obs");
      await db.insert(personalityObservations).values({
        id,
        userId: user.id,
        dimension: body.dimension.trim(),
        sourceKind: body.sourceKind,
        statement: body.statement.trim(),
        evidenceSummary: body.evidenceSummary.trim(),
        userStatus: "accepted",
        createdAt: now,
        updatedAt: now,
      });
      return jsonOk({ id }, 201);
    }

    // thinking_exercise
    const id = newId("exr");
    let lyraCritique =
      "Gemini AI is not configured (`GEMINI_API_KEY` missing), so your reasoning is saved for your own independent review without automated critique.";
    const aiStatus = getAiRuntimeStatus();
    const client = getGeminiClient();

    if (aiStatus.configured && client) {
      try {
        const critiqueRes = await client.models.generateContent({
          model: aiStatus.reasoningModel,
          contents: `You are LYRA in ${body.mindMode.toUpperCase()} mode facilitating an Independent Thinking Gym exercise (${body.exerciseType}).
Prompt given to the user: "${body.prompt}"
User's own reasoning FIRST: "${body.userReasoning}"

Respond concisely (under 220 words):
1. Acknowledge what is strongest in the user's reasoning.
2. Identify 1-2 hidden assumptions, missing variables, or counterarguments.
3. Ask 1 sharp follow-up question so the user can revise their own position independently.`,
        });
        lyraCritique = critiqueRes.text?.trim() || lyraCritique;
      } catch (err) {
        lyraCritique = `Could not fetch Gemini critique (${err instanceof Error ? err.message : "error"}). Your reasoning has been saved.`;
      }
    }

    await db.insert(thinkingExercises).values({
      id,
      userId: user.id,
      exerciseType: body.exerciseType,
      mindMode: body.mindMode,
      prompt: body.prompt.trim(),
      userReasoning: body.userReasoning.trim(),
      lyraCritique,
      revisedReasoning: "",
      takeaway: "",
      createdAt: now,
    });

    await awardXp({
      userId: user.id,
      skillSlug: "problem_solving",
      baseAmount: 45,
      sourceType: "thinking_gym",
      sourceId: id,
      verificationType: "verified",
      reason: `Completed Independent Thinking Gym (${body.exerciseType})`,
      idempotencyKey: `gym_${id}`,
    });

    return jsonOk({ id, lyraCritique, aiConfigured: aiStatus.configured }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireCurrentUser();
    const body = compassPatchSchema.parse(await req.json());
    const db = getDb();
    const now = nowIso();

    if (body.kind === "revise_belief") {
      const [belief] = await db
        .select()
        .from(beliefRecords)
        .where(and(eq(beliefRecords.id, body.id), eq(beliefRecords.userId, user.id)))
        .limit(1);
      if (!belief) return jsonOk({ error: "Belief not found" }, 404);

      // Immutable history snapshot before updating current belief
      await db.insert(beliefRevisions).values({
        id: newId("brev"),
        beliefId: belief.id,
        userId: user.id,
        previousStatement: belief.statement,
        previousConfidence: belief.confidence,
        revisionNote: body.revisionNote.trim(),
        createdAt: now,
      });

      await db
        .update(beliefRecords)
        .set({
          statement: body.statement.trim(),
          confidence: body.confidence,
          challengingEvidence: body.challengingEvidence ?? belief.challengingEvidence,
          currentStatus: body.currentStatus ?? "revised",
          updatedAt: now,
        })
        .where(eq(beliefRecords.id, belief.id));

      return jsonOk({ ok: true });
    }

    if (body.kind === "review_decision") {
      await db
        .update(decisionRecords)
        .set({
          finalDecision: body.finalDecision ?? undefined,
          actualOutcome: body.actualOutcome.trim(),
          status: body.status,
          updatedAt: now,
        })
        .where(and(eq(decisionRecords.id, body.id), eq(decisionRecords.userId, user.id)));
      return jsonOk({ ok: true });
    }

    if (body.kind === "update_observation") {
      await db
        .update(personalityObservations)
        .set({
          statement: body.statement ?? undefined,
          userStatus: body.userStatus,
          updatedAt: now,
        })
        .where(
          and(
            eq(personalityObservations.id, body.id),
            eq(personalityObservations.userId, user.id)
          )
        );
      return jsonOk({ ok: true });
    }

    if (body.kind === "archive_prompt") {
      await db
        .update(customReflectionPrompts)
        .set({ isArchived: body.isArchived })
        .where(
          and(
            eq(customReflectionPrompts.id, body.id),
            eq(customReflectionPrompts.userId, user.id)
          )
        );
      return jsonOk({ ok: true });
    }

    await db
      .update(thinkingExercises)
      .set({
        revisedReasoning: body.revisedReasoning.trim(),
        takeaway: body.takeaway.trim(),
      })
      .where(and(eq(thinkingExercises.id, body.id), eq(thinkingExercises.userId, user.id)));

    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
