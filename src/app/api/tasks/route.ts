import { and, asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { goals, subtasks, tasks } from "@/db/schema";
import { requireCurrentUser } from "@/server/auth/session";
import { handleApiError, jsonOk } from "@/server/http/response";
import { awardXp } from "@/server/rpg/engine";
import { emitSystemEvent } from "@/server/security/audit";
import { newId, nowIso } from "@/server/shared/utils";

const createTaskSchema = z.object({
  title: z.string().min(2).max(160),
  description: z.string().max(1000).default(""),
  priority: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  category: z.string().min(1).max(60).default("general"),
  dueDate: z.string().max(40).nullable().optional(),
  recurrenceRule: z.string().max(60).nullable().optional(),
  estimatedMinutes: z.number().int().min(5).max(600).default(30),
  goalId: z.string().nullable().optional(),
  subtasks: z.array(z.string().min(1).max(140)).max(15).optional(),
});

const updateTaskSchema = z.object({
  id: z.string().min(3),
  title: z.string().min(2).max(160).optional(),
  status: z.enum(["todo", "in_progress", "done", "deferred"]).optional(),
  priority: z.enum(["low", "medium", "high", "critical"]).optional(),
  dueDate: z.string().max(40).nullable().optional(),
  toggleSubtaskId: z.string().optional(),
});

export async function GET() {
  try {
    const user = await requireCurrentUser();
    const db = getDb();
    const [userTasks, userSubtasks] = await Promise.all([
      db.select().from(tasks).where(eq(tasks.userId, user.id)).orderBy(desc(tasks.createdAt)),
      db.select().from(subtasks).where(eq(subtasks.userId, user.id)).orderBy(asc(subtasks.sortOrder)),
    ]);

    const subByTask = new Map<string, typeof userSubtasks>();
    for (const s of userSubtasks) {
      const list = subByTask.get(s.taskId) ?? [];
      list.push(s);
      subByTask.set(s.taskId, list);
    }

    return jsonOk({
      tasks: userTasks.map((t) => ({ ...t, subtasks: subByTask.get(t.id) ?? [] })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireCurrentUser();
    const body = createTaskSchema.parse(await req.json());
    const db = getDb();

    if (body.goalId) {
      const [g] = await db
        .select({ id: goals.id })
        .from(goals)
        .where(and(eq(goals.id, body.goalId), eq(goals.userId, user.id)))
        .limit(1);
      if (!g) return jsonOk({ error: "Linked goal not found" }, 404);
    }

    const id = newId("tsk");
    const now = nowIso();
    await db.insert(tasks).values({
      id,
      userId: user.id,
      goalId: body.goalId ?? null,
      title: body.title.trim(),
      description: body.description.trim(),
      priority: body.priority,
      category: body.category,
      status: "todo",
      dueDate: body.dueDate ?? null,
      recurrenceRule: body.recurrenceRule ?? null,
      estimatedMinutes: body.estimatedMinutes,
      verificationType: "self_reported",
      createdAt: now,
      updatedAt: now,
    });

    if (body.subtasks?.length) {
      for (let i = 0; i < body.subtasks.length; i++) {
        await db.insert(subtasks).values({
          id: newId("sub"),
          taskId: id,
          userId: user.id,
          title: body.subtasks[i].trim(),
          completed: false,
          sortOrder: i,
          createdAt: now,
        });
      }
    }

    await emitSystemEvent({
      userId: user.id,
      eventType: "task_created",
      source: "tasks_api",
      entityType: "task",
      entityId: id,
      payload: { title: body.title, priority: body.priority },
    });

    return jsonOk({ id }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireCurrentUser();
    const body = updateTaskSchema.parse(await req.json());
    const db = getDb();
    const now = nowIso();

    const [task] = await db
      .select()
      .from(tasks)
      .where(and(eq(tasks.id, body.id), eq(tasks.userId, user.id)))
      .limit(1);
    if (!task) return jsonOk({ error: "Task not found" }, 404);

    if (body.toggleSubtaskId) {
      const [sub] = await db
        .select()
        .from(subtasks)
        .where(
          and(
            eq(subtasks.id, body.toggleSubtaskId),
            eq(subtasks.taskId, task.id),
            eq(subtasks.userId, user.id)
          )
        )
        .limit(1);
      if (sub) {
        await db
          .update(subtasks)
          .set({ completed: !sub.completed })
          .where(eq(subtasks.id, sub.id));
      }
    }

    const nextStatus = body.status ?? task.status;
    const transitioningToDone = task.status !== "done" && nextStatus === "done";

    await db
      .update(tasks)
      .set({
        title: body.title ?? task.title,
        status: nextStatus,
        priority: body.priority ?? task.priority,
        dueDate: body.dueDate !== undefined ? body.dueDate : task.dueDate,
        completedAt: transitioningToDone ? now : nextStatus !== "done" ? null : task.completedAt,
        updatedAt: now,
      })
      .where(and(eq(tasks.id, task.id), eq(tasks.userId, user.id)));

    let xpAwarded = 0;
    if (transitioningToDone) {
      const skillSlug =
        task.category === "academics"
          ? "intelligence"
          : task.category === "ai" || task.category === "project"
          ? "programming"
          : "consistency";

      const xpRes = await awardXp({
        userId: user.id,
        skillSlug,
        baseAmount: task.priority === "critical" ? 55 : task.priority === "high" ? 40 : 25,
        sourceType: "task_completion",
        sourceId: task.id,
        verificationType: "self_reported",
        reason: `Completed task: ${task.title}`,
        idempotencyKey: `task_done_${task.id}`,
      });
      xpAwarded = xpRes.awardedXp;

      await emitSystemEvent({
        userId: user.id,
        eventType: "task_completed",
        source: "tasks_api",
        entityType: "task",
        entityId: task.id,
        payload: { title: task.title, xpAwarded },
        idempotencyKey: `evt_task_done_${task.id}`,
      });
    }

    return jsonOk({ ok: true, xpAwarded });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireCurrentUser();
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return jsonOk({ error: "Missing task id" }, 400);
    const db = getDb();
    await db.delete(tasks).where(and(eq(tasks.id, id), eq(tasks.userId, user.id)));
    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
