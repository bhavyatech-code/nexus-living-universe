import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { notifications, skills, achievements, systemEvents } from "@/db/schema";
import { requireCurrentUser } from "@/server/auth/session";
import { buildPersonalDashboardSummary } from "@/server/context/summary";
import { getAiRuntimeStatus } from "@/server/ai/config";
import { handleApiError, jsonOk } from "@/server/http/response";

export async function GET() {
  try {
    const user = await requireCurrentUser();
    const db = getDb();
    const [summary, userSkills, userAchievements, recentNotifications, recentEvents] = await Promise.all([
      buildPersonalDashboardSummary(user.id),
      db.select().from(skills).where(eq(skills.userId, user.id)),
      db.select().from(achievements).where(eq(achievements.userId, user.id)).orderBy(desc(achievements.unlockedAt)),
      db.select().from(notifications).where(eq(notifications.userId, user.id)).orderBy(desc(notifications.createdAt)).limit(10),
      db.select().from(systemEvents).where(eq(systemEvents.userId, user.id)).orderBy(desc(systemEvents.createdAt)).limit(8),
    ]);

    return jsonOk({
      user,
      ai: getAiRuntimeStatus(),
      ...summary,
      skills: userSkills,
      achievements: userAchievements,
      notifications: recentNotifications,
      recentEvents,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

const markReadSchema = z.object({
  notificationId: z.string().optional(),
  markAll: z.boolean().optional(),
});

export async function PATCH(req: Request) {
  try {
    const user = await requireCurrentUser();
    const body = markReadSchema.parse(await req.json());
    const db = getDb();

    if (body.markAll) {
      await db
        .update(notifications)
        .set({ isRead: true })
        .where(eq(notifications.userId, user.id));
    } else if (body.notificationId) {
      await db
        .update(notifications)
        .set({ isRead: true })
        .where(and(eq(notifications.id, body.notificationId), eq(notifications.userId, user.id)));
    }
    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
