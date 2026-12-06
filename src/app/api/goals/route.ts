import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { goals } from "@/db/schema";
import { requireCurrentUser } from "@/server/auth/session";
import { handleApiError, jsonOk } from "@/server/http/response";
import { awardXp } from "@/server/rpg/engine";
import { emitSystemEvent } from "@/server/security/audit";
import { newId, nowIso } from "@/server/shared/utils";

const createGoalSchema = z.object({
  title: z.string().min(2).max(160),
  description: z.string().max(1000).default(""),
  horizon: z.enum(["short_term", "long_term"]).default("short_term"),
  category: z.string().min(1).max(60).default("engineering"),
  targetDate: z.string().max(40).nullable().optional(),
  dependencyGoalId: z.string().nullable().optional(),
  milestones: z
    .array(z.object({ title: z.string().min(1).max(160), done: z.boolean().default(false) }))
    .max(20)
    .default([]),
});

const updateGoalSchema = z.object({
  id: z.string().min(3),
  progressPercent: z.number().int().min(0).max(100).optional(),
  status: z.enum(["active", "paused", "completed", "archived"]).optional(),
  milestones: z
    .array(z.object({ title: z.string().min(1).max(160), done: z.boolean() }))
    .optional(),
  aiActionPlan: z.string().max(3000).optional(),
});

export async function GET() {
  try {
    const user = await requireCurrentUser();
    const db = getDb();
    const rows = await db
      .select()
      .from(goals)
      .where(eq(goals.userId, user.id))
      .orderBy(desc(goals.updatedAt));
    return jsonOk({ goals: rows });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireCurrentUser();
    const body = createGoalSchema.parse(await req.json());
    const db = getDb();
    const id = newId("gol");
    const now = nowIso();

    const completedCount = body.milestones.filter((m) => m.done).length;
    const initialProgress =
      body.milestones.length > 0
        ? Math.round((completedCount / body.milestones.length) * 100)
        : 0;

    await db.insert(goals).values({
      id,
      userId: user.id,
      title: body.title.trim(),
      description: body.description.trim(),
      horizon: body.horizon,
      category: body.category,
      status: "active",
      progressPercent: initialProgress,
      targetDate: body.targetDate ?? null,
      dependencyGoalId: body.dependencyGoalId ?? null,
      milestonesJson: JSON.stringify(body.milestones),
      aiActionPlan: "",
      createdAt: now,
      updatedAt: now,
    });

    await emitSystemEvent({
      userId: user.id,
      eventType: "goal_created",
      source: "goals_api",
      entityType: "goal",
      entityId: id,
      payload: { title: body.title, horizon: body.horizon },
    });

    return jsonOk({ id }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireCurrentUser();
    const body = updateGoalSchema.parse(await req.json());
    const db = getDb();

    const [goal] = await db
      .select()
      .from(goals)
      .where(and(eq(goals.id, body.id), eq(goals.userId, user.id)))
      .limit(1);
    if (!goal) return jsonOk({ error: "Goal not found" }, 404);

    let progress = body.progressPercent ?? goal.progressPercent;
    if (body.milestones && body.milestones.length > 0 && body.progressPercent === undefined) {
      const doneCount = body.milestones.filter((m) => m.done).length;
      progress = Math.round((doneCount / body.milestones.length) * 100);
    }

    const nextStatus = body.status ?? (progress === 100 ? "completed" : goal.status);
    await db
      .update(goals)
      .set({
        progressPercent: progress,
        status: nextStatus,
        milestonesJson: body.milestones ? JSON.stringify(body.milestones) : goal.milestonesJson,
        aiActionPlan: body.aiActionPlan ?? goal.aiActionPlan,
        updatedAt: nowIso(),
      })
      .where(and(eq(goals.id, goal.id), eq(goals.userId, user.id)));

    if (goal.status !== "completed" && nextStatus === "completed") {
      await awardXp({
        userId: user.id,
        skillSlug: "consistency",
        baseAmount: 90,
        sourceType: "goal_completed",
        sourceId: goal.id,
        verificationType: "verified",
        reason: `Achieved goal: ${goal.title}`,
        idempotencyKey: `goal_done_${goal.id}`,
      });
    }

    return jsonOk({ ok: true, progressPercent: progress, status: nextStatus });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireCurrentUser();
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return jsonOk({ error: "Missing goal id" }, 400);
    const db = getDb();
    await db.delete(goals).where(and(eq(goals.id, id), eq(goals.userId, user.id)));
    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
