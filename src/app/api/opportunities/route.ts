import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { networkingContacts, opportunities, tasks } from "@/db/schema";
import { requireCurrentUser } from "@/server/auth/session";
import { handleApiError, jsonOk } from "@/server/http/response";
import { awardXp } from "@/server/rpg/engine";
import { newId, nowIso, sanitizeExternalUrl } from "@/server/shared/utils";

const oppPostSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("opportunity"),
    name: z.string().min(2).max(160),
    description: z.string().min(4).max(1500),
    category: z.enum([
      "hackathon",
      "internship",
      "fellowship",
      "scholarship",
      "research",
      "competition",
      "conference",
      "startup_program",
    ]),
    officialSource: z.string().min(2).max(120),
    applicationUrl: z.string().url().max(400),
    eligibility: z.string().max(300).default("Verify on official page"),
    location: z.string().max(120).default("Remote / India"),
    deadlineAt: z.string().max(40).nullable().optional(),
    estimatedPrepHours: z.number().int().min(1).max(200).default(12),
  }),
  z.object({
    kind: z.literal("networking"),
    name: z.string().min(2).max(120),
    roleOrCommunity: z.string().min(2).max(160),
    platform: z.string().max(60).default("GitHub"),
    profileUrl: z.string().max(300).default(""),
    sharedInterest: z.string().max(300).default(""),
    outreachDraft: z.string().max(1200).default(""),
  }),
]);

const oppPatchSchema = z.object({
  kind: z.enum(["opportunity_status", "schedule_prep_task", "networking_status"]),
  id: z.string().min(3),
  status: z.string().optional(),
  notes: z.string().max(1000).optional(),
  outreachDraft: z.string().max(1500).optional(),
});

export async function GET() {
  try {
    const user = await requireCurrentUser();
    const db = getDb();
    const [opps, contacts] = await Promise.all([
      db.select().from(opportunities).where(eq(opportunities.userId, user.id)).orderBy(desc(opportunities.updatedAt)),
      db.select().from(networkingContacts).where(eq(networkingContacts.userId, user.id)).orderBy(desc(networkingContacts.createdAt)),
    ]);
    return jsonOk({ opportunities: opps, networkingContacts: contacts });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireCurrentUser();
    const body = oppPostSchema.parse(await req.json());
    const db = getDb();
    const now = nowIso();

    if (body.kind === "opportunity") {
      const id = newId("opp");
      const cleanUrl = sanitizeExternalUrl(body.applicationUrl);
      if (!cleanUrl) return jsonOk({ error: "Invalid application URL" }, 400);

      await db.insert(opportunities).values({
        id,
        userId: user.id,
        name: body.name.trim(),
        description: body.description.trim(),
        category: body.category,
        officialSource: body.officialSource.trim(),
        applicationUrl: cleanUrl,
        eligibility: body.eligibility.trim(),
        location: body.location.trim(),
        deadlineAt: body.deadlineAt ?? null,
        estimatedPrepHours: body.estimatedPrepHours,
        status: "interested",
        participationPlanJson: JSON.stringify({
          checklist: [
            "1. Confirm eligibility & official rules",
            "2. Check deadline against academic exam calendar",
            "3. Brainstorm 2 concrete project/application angles",
            "4. Schedule focused preparation blocks",
            "5. Prepare submission & post-event reflection",
          ],
        }),
        lastVerifiedAt: now,
        createdAt: now,
        updatedAt: now,
      });
      return jsonOk({ id }, 201);
    }

    const id = newId("net");
    await db.insert(networkingContacts).values({
      id,
      userId: user.id,
      name: body.name.trim(),
      roleOrCommunity: body.roleOrCommunity.trim(),
      platform: body.platform,
      profileUrl: body.profileUrl ? sanitizeExternalUrl(body.profileUrl) : "",
      sharedInterest: body.sharedInterest.trim(),
      outreachDraft: body.outreachDraft.trim(),
      status: "identified",
      createdAt: now,
    });
    return jsonOk({ id }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireCurrentUser();
    const body = oppPatchSchema.parse(await req.json());
    const db = getDb();
    const now = nowIso();

    if (body.kind === "opportunity_status") {
      const [opp] = await db
        .select()
        .from(opportunities)
        .where(and(eq(opportunities.id, body.id), eq(opportunities.userId, user.id)))
        .limit(1);
      if (!opp) return jsonOk({ error: "Opportunity not found" }, 404);

      const nextStatus = body.status ?? opp.status;
      await db
        .update(opportunities)
        .set({ status: nextStatus, updatedAt: now })
        .where(eq(opportunities.id, opp.id));

      if (
        opp.status !== "participating" &&
        opp.status !== "completed" &&
        (nextStatus === "applied" || nextStatus === "participating" || nextStatus === "completed")
      ) {
        await awardXp({
          userId: user.id,
          skillSlug: "entrepreneurship",
          baseAmount: nextStatus === "completed" ? 100 : 45,
          sourceType: "opportunity_participation",
          sourceId: opp.id,
          verificationType: "verified",
          reason: `Opportunity milestone (${nextStatus}): ${opp.name}`,
          idempotencyKey: `opp_${opp.id}_${nextStatus}`,
        });
      }
      return jsonOk({ ok: true });
    }

    if (body.kind === "schedule_prep_task") {
      const [opp] = await db
        .select()
        .from(opportunities)
        .where(and(eq(opportunities.id, body.id), eq(opportunities.userId, user.id)))
        .limit(1);
      if (!opp) return jsonOk({ error: "Opportunity not found" }, 404);

      const taskId = newId("tsk");
      await db.insert(tasks).values({
        id: taskId,
        userId: user.id,
        title: `Prepare for ${opp.name}`,
        description: `Official link: ${opp.applicationUrl}`,
        priority: "high",
        category: "career",
        status: "todo",
        dueDate: opp.deadlineAt ?? null,
        estimatedMinutes: 60,
        verificationType: "self_reported",
        createdAt: now,
        updatedAt: now,
      });
      return jsonOk({ ok: true, taskId }, 201);
    }

    await db
      .update(networkingContacts)
      .set({
        status: body.status ?? undefined,
        notes: body.notes ?? undefined,
        outreachDraft: body.outreachDraft ?? undefined,
      })
      .where(and(eq(networkingContacts.id, body.id), eq(networkingContacts.userId, user.id)));

    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
