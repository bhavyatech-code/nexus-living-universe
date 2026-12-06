import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import {
  academicSubjects,
  achievements,
  auditLogs,
  beliefRecords,
  beliefRevisions,
  decisionRecords,
  examinations,
  goals,
  habits,
  journalEntries,
  knowledgeNotes,
  memoryRecords,
  opportunities,
  quests,
  skills,
  studySessions,
  tasks,
  userPreferences,
  userProfiles,
  users,
} from "@/db/schema";
import { clearSessionCookie, requireCurrentUser } from "@/server/auth/session";
import { handleApiError, jsonOk } from "@/server/http/response";
import { writeAuditLog } from "@/server/security/audit";
import { nowIso } from "@/server/shared/utils";

const settingsUpdateSchema = z.object({
  displayName: z.string().min(2).max(60).optional(),
  academicStage: z.string().max(100).optional(),
  institution: z.string().max(120).optional(),
  fieldOfStudy: z.string().max(120).optional(),
  location: z.string().max(80).optional(),
  interests: z.array(z.string().max(60)).max(20).optional(),
  careerGoals: z.array(z.string().max(140)).max(10).optional(),
  activeProjectsSummary: z.string().max(500).optional(),
  availableHoursPerDay: z.number().min(0.5).max(16).optional(),
  currentCapacityNote: z.string().max(300).optional(),
  proactiveBriefingsEnabled: z.boolean().optional(),
  briefingFrequency: z.enum(["daily", "weekly", "paused"]).optional(),
  independentMindMode: z.enum(["explore", "challenge", "reflect"]).optional(),
  challengeIntensity: z.enum(["gentle", "balanced", "rigorous"]).optional(),
  expenseTrackingEnabled: z.boolean().optional(),
  notificationsEnabled: z.boolean().optional(),
  lyraAskBeforeAnswering: z.boolean().optional(),
});

export async function GET(req: Request) {
  try {
    const user = await requireCurrentUser();
    const db = getDb();
    const exportMode = new URL(req.url).searchParams.get("export") === "1";

    if (exportMode) {
      const [
        profile,
        preferences,
        userGoals,
        userTasks,
        userHabits,
        subjects,
        exams,
        sessions,
        notes,
        userSkills,
        userQuests,
        userAchievements,
        memories,
        opps,
        journals,
        beliefs,
        revisions,
        decisions,
      ] = await Promise.all([
        db.select().from(userProfiles).where(eq(userProfiles.userId, user.id)),
        db.select().from(userPreferences).where(eq(userPreferences.userId, user.id)),
        db.select().from(goals).where(eq(goals.userId, user.id)),
        db.select().from(tasks).where(eq(tasks.userId, user.id)),
        db.select().from(habits).where(eq(habits.userId, user.id)),
        db.select().from(academicSubjects).where(eq(academicSubjects.userId, user.id)),
        db.select().from(examinations).where(eq(examinations.userId, user.id)),
        db.select().from(studySessions).where(eq(studySessions.userId, user.id)),
        db.select().from(knowledgeNotes).where(eq(knowledgeNotes.userId, user.id)),
        db.select().from(skills).where(eq(skills.userId, user.id)),
        db.select().from(quests).where(eq(quests.userId, user.id)),
        db.select().from(achievements).where(eq(achievements.userId, user.id)),
        db.select().from(memoryRecords).where(eq(memoryRecords.userId, user.id)),
        db.select().from(opportunities).where(eq(opportunities.userId, user.id)),
        db.select().from(journalEntries).where(eq(journalEntries.userId, user.id)),
        db.select().from(beliefRecords).where(eq(beliefRecords.userId, user.id)),
        db.select().from(beliefRevisions).where(eq(beliefRevisions.userId, user.id)),
        db.select().from(decisionRecords).where(eq(decisionRecords.userId, user.id)),
      ]);

      await writeAuditLog({
        userId: user.id,
        action: "user_data_exported",
        targetType: "user",
        targetId: user.id,
      });

      return new Response(
        JSON.stringify(
          {
            exportedAt: nowIso(),
            user,
            profile: profile[0],
            preferences: preferences[0],
            goals: userGoals,
            tasks: userTasks,
            habits: userHabits,
            academicSubjects: subjects,
            examinations: exams,
            studySessions: sessions,
            knowledgeNotes: notes,
            skills: userSkills,
            quests: userQuests,
            achievements: userAchievements,
            memories,
            opportunities: opps,
            journalEntries: journals,
            beliefs,
            beliefRevisions: revisions,
            decisions,
          },
          null,
          2
        ),
        {
          headers: {
            "Content-Type": "application/json",
            "Content-Disposition": `attachment; filename="nexus-export-${user.id}.json"`,
          },
        }
      );
    }

    const [profile, preferences, logs] = await Promise.all([
      db.select().from(userProfiles).where(eq(userProfiles.userId, user.id)).limit(1),
      db.select().from(userPreferences).where(eq(userPreferences.userId, user.id)).limit(1),
      db.select().from(auditLogs).where(eq(auditLogs.userId, user.id)).orderBy(desc(auditLogs.createdAt)).limit(30),
    ]);

    return jsonOk({
      user,
      profile: profile[0] ?? null,
      preferences: preferences[0] ?? null,
      auditLogs: logs,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireCurrentUser();
    const body = settingsUpdateSchema.parse(await req.json());
    const db = getDb();
    const now = nowIso();

    if (body.displayName) {
      await db
        .update(users)
        .set({ displayName: body.displayName.trim(), updatedAt: now })
        .where(eq(users.id, user.id));
    }

    const [prof] = await db
      .select()
      .from(userProfiles)
      .where(eq(userProfiles.userId, user.id))
      .limit(1);

    if (prof) {
      await db
        .update(userProfiles)
        .set({
          academicStage: body.academicStage ?? prof.academicStage,
          institution: body.institution ?? prof.institution,
          fieldOfStudy: body.fieldOfStudy ?? prof.fieldOfStudy,
          location: body.location ?? prof.location,
          interestsJson: body.interests ? JSON.stringify(body.interests) : prof.interestsJson,
          careerGoalsJson: body.careerGoals ? JSON.stringify(body.careerGoals) : prof.careerGoalsJson,
          activeProjectsSummary: body.activeProjectsSummary ?? prof.activeProjectsSummary,
          availableHoursPerDay: body.availableHoursPerDay ?? prof.availableHoursPerDay,
          currentCapacityNote: body.currentCapacityNote ?? prof.currentCapacityNote,
          updatedAt: now,
        })
        .where(eq(userProfiles.userId, user.id));
    }

    const [prefs] = await db
      .select()
      .from(userPreferences)
      .where(eq(userPreferences.userId, user.id))
      .limit(1);

    if (prefs) {
      await db
        .update(userPreferences)
        .set({
          proactiveBriefingsEnabled:
            body.proactiveBriefingsEnabled ?? prefs.proactiveBriefingsEnabled,
          briefingFrequency: body.briefingFrequency ?? prefs.briefingFrequency,
          independentMindMode: body.independentMindMode ?? prefs.independentMindMode,
          challengeIntensity: body.challengeIntensity ?? prefs.challengeIntensity,
          expenseTrackingEnabled: body.expenseTrackingEnabled ?? prefs.expenseTrackingEnabled,
          notificationsEnabled: body.notificationsEnabled ?? prefs.notificationsEnabled,
          lyraAskBeforeAnswering: body.lyraAskBeforeAnswering ?? prefs.lyraAskBeforeAnswering,
          updatedAt: now,
        })
        .where(eq(userPreferences.userId, user.id));
    }

    await writeAuditLog({
      userId: user.id,
      action: "settings_updated",
      targetType: "user",
      targetId: user.id,
    });

    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE() {
  try {
    const user = await requireCurrentUser();
    const db = getDb();
    await writeAuditLog({
      userId: null,
      action: "account_deleted",
      targetType: "user",
      targetId: user.id,
    });
    await db.delete(users).where(eq(users.id, user.id));
    await clearSessionCookie();
    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
