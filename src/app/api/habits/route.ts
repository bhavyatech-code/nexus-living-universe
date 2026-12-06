import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { habitLogs, habits } from "@/db/schema";
import { requireCurrentUser } from "@/server/auth/session";
import { handleApiError, jsonOk } from "@/server/http/response";
import { awardXp } from "@/server/rpg/engine";
import { newId, nowIso, todayDateStr } from "@/server/shared/utils";

const createHabitSchema = z.object({
  title: z.string().min(2).max(120),
  category: z.string().min(2).max(40).default("growth"),
  targetPerWeek: z.number().int().min(1).max(7).default(4),
});

const logHabitSchema = z.object({
  action: z.enum(["log", "pause"]),
  habitId: z.string().min(3),
  energyLevel: z.number().int().min(1).max(5).default(3),
  note: z.string().max(400).default(""),
});

export async function GET() {
  try {
    const user = await requireCurrentUser();
    const db = getDb();
    const [userHabits, logs] = await Promise.all([
      db.select().from(habits).where(eq(habits.userId, user.id)).orderBy(desc(habits.createdAt)),
      db.select().from(habitLogs).where(eq(habitLogs.userId, user.id)).orderBy(desc(habitLogs.loggedDate)).limit(60),
    ]);
    return jsonOk({ habits: userHabits, logs });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireCurrentUser();
    const body = createHabitSchema.parse(await req.json());
    const db = getDb();
    const id = newId("hab");
    await db.insert(habits).values({
      id,
      userId: user.id,
      title: body.title.trim(),
      category: body.category,
      targetPerWeek: body.targetPerWeek,
      currentStreak: 0,
      longestStreak: 0,
      isPaused: false,
      createdAt: nowIso(),
    });
    return jsonOk({ id }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireCurrentUser();
    const body = logHabitSchema.parse(await req.json());
    const db = getDb();

    const [habit] = await db
      .select()
      .from(habits)
      .where(and(eq(habits.id, body.habitId), eq(habits.userId, user.id)))
      .limit(1);
    if (!habit) return jsonOk({ error: "Habit not found" }, 404);

    if (body.action === "pause") {
      await db
        .update(habits)
        .set({ isPaused: !habit.isPaused })
        .where(eq(habits.id, habit.id));
      return jsonOk({ ok: true, isPaused: !habit.isPaused });
    }

    const today = todayDateStr();
    const existingLog = await db
      .select()
      .from(habitLogs)
      .where(and(eq(habitLogs.habitId, habit.id), eq(habitLogs.loggedDate, today)))
      .limit(1);

    if (existingLog.length > 0) {
      return jsonOk({ ok: true, alreadyLoggedToday: true });
    }

    await db.insert(habitLogs).values({
      id: newId("hlg"),
      habitId: habit.id,
      userId: user.id,
      loggedDate: today,
      energyLevel: body.energyLevel,
      note: body.note,
      createdAt: nowIso(),
    });

    // Supportive streak: increments gently, never deducts XP or shames for skipped days
    const nextStreak = habit.currentStreak + 1;
    const nextLongest = Math.max(habit.longestStreak, nextStreak);
    await db
      .update(habits)
      .set({
        currentStreak: nextStreak,
        longestStreak: nextLongest,
        lastCompletedDate: today,
      })
      .where(eq(habits.id, habit.id));

    await awardXp({
      userId: user.id,
      skillSlug: "consistency",
      baseAmount: 25,
      sourceType: "habit_log",
      sourceId: habit.id,
      verificationType: "self_reported",
      reason: `Logged habit: ${habit.title}`,
      idempotencyKey: `habit_${habit.id}_${today}`,
    });

    return jsonOk({ ok: true, currentStreak: nextStreak });
  } catch (err) {
    return handleApiError(err);
  }
}
