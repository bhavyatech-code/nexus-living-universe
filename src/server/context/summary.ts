import { and, asc, desc, eq, ne } from "drizzle-orm";
import { getDb } from "@/db";
import {
  academicSubjects,
  careerProjects,
  examinations,
  goals,
  habits,
  notifications,
  opportunities,
  quests,
  skills,
  studySessions,
  tasks,
  userPreferences,
  userProfiles,
  xpTransactions,
} from "@/db/schema";
import { todayDateStr } from "@/server/shared/utils";

export interface SanctuaryDashboardSummary {
  profile: typeof userProfiles.$inferSelect | null;
  preferences: typeof userPreferences.$inferSelect | null;
  whatMattersToday: Array<{ id: string; title: string; priority: string; dueDate: string | null; category: string }>;
  overdueTasks: Array<{ id: string; title: string; dueDate: string | null; priority: string }>;
  upcomingDeadlines: Array<{ kind: "exam" | "task" | "opportunity"; id: string; title: string; date: string }>;
  fallingBehindGoals: Array<{ id: string; title: string; progressPercent: number; targetDate: string | null }>;
  recentAccomplishments: Array<{ id: string; title: string; timestamp: string; detail: string }>;
  activeQuests: Array<typeof quests.$inferSelect>;
  unreadNotificationsCount: number;
  recommendedFocus: string;
  activeCapacityAlert: string | null;
}

export async function buildPersonalDashboardSummary(userId: string): Promise<SanctuaryDashboardSummary> {
  const db = getDb();
  const today = todayDateStr();
  const nowIso = new Date().toISOString();

  const [profile] = await db
    .select()
    .from(userProfiles)
    .where(eq(userProfiles.userId, userId))
    .limit(1);

  const [preferences] = await db
    .select()
    .from(userPreferences)
    .where(eq(userPreferences.userId, userId))
    .limit(1);

  const openTasks = await db
    .select()
    .from(tasks)
    .where(and(eq(tasks.userId, userId), ne(tasks.status, "done"), ne(tasks.status, "deferred")))
    .orderBy(asc(tasks.dueDate));

  const priorityRank: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };

  const overdueTasks = openTasks
    .filter((t) => t.dueDate && t.dueDate.slice(0, 10) < today)
    .map((t) => ({ id: t.id, title: t.title, dueDate: t.dueDate, priority: t.priority }));

  const whatMattersToday = [...openTasks]
    .sort((a, b) => {
      const pDiff = (priorityRank[a.priority] ?? 2) - (priorityRank[b.priority] ?? 2);
      if (pDiff !== 0) return pDiff;
      return (a.dueDate ?? "9999-12-31").localeCompare(b.dueDate ?? "9999-12-31");
    })
    .slice(0, 5)
    .map((t) => ({
      id: t.id,
      title: t.title,
      priority: t.priority,
      dueDate: t.dueDate,
      category: t.category,
    }));

  const upcomingExams = await db
    .select()
    .from(examinations)
    .where(and(eq(examinations.userId, userId), eq(examinations.status, "upcoming")))
    .orderBy(asc(examinations.examDate))
    .limit(5);

  const activeOpps = await db
    .select()
    .from(opportunities)
    .where(eq(opportunities.userId, userId))
    .orderBy(asc(opportunities.deadlineAt))
    .limit(8);

  const upcomingDeadlines: SanctuaryDashboardSummary["upcomingDeadlines"] = [
    ...upcomingExams.map((e) => ({
      kind: "exam" as const,
      id: e.id,
      title: e.title,
      date: e.examDate,
    })),
    ...openTasks
      .filter((t) => t.dueDate && t.dueDate.slice(0, 10) >= today)
      .slice(0, 4)
      .map((t) => ({
        kind: "task" as const,
        id: t.id,
        title: t.title,
        date: t.dueDate!,
      })),
    ...activeOpps
      .filter((o) => o.deadlineAt && o.deadlineAt >= today && o.status !== "expired" && o.status !== "rejected")
      .slice(0, 3)
      .map((o) => ({
        kind: "opportunity" as const,
        id: o.id,
        title: o.name,
        date: o.deadlineAt!,
      })),
  ].sort((a, b) => a.date.localeCompare(b.date));

  const activeGoals = await db
    .select()
    .from(goals)
    .where(and(eq(goals.userId, userId), eq(goals.status, "active")));

  const fallingBehindGoals = activeGoals
    .filter((g) => {
      if (!g.targetDate) return g.progressPercent < 25;
      const daysLeft = (new Date(g.targetDate).getTime() - Date.now()) / 86400000;
      return daysLeft <= 21 && g.progressPercent < 50;
    })
    .slice(0, 4)
    .map((g) => ({
      id: g.id,
      title: g.title,
      progressPercent: g.progressPercent,
      targetDate: g.targetDate,
    }));

  const recentDoneTasks = await db
    .select()
    .from(tasks)
    .where(and(eq(tasks.userId, userId), eq(tasks.status, "done")))
    .orderBy(desc(tasks.completedAt))
    .limit(4);

  const recentStudy = await db
    .select()
    .from(studySessions)
    .where(eq(studySessions.userId, userId))
    .orderBy(desc(studySessions.createdAt))
    .limit(3);

  const recentAccomplishments = [
    ...recentDoneTasks.map((t) => ({
      id: t.id,
      title: `Completed: ${t.title}`,
      timestamp: t.completedAt ?? t.updatedAt,
      detail: `${t.category} (${t.verificationType})`,
    })),
    ...recentStudy.map((s) => ({
      id: s.id,
      title: `Study: ${s.topic}`,
      timestamp: s.createdAt,
      detail: `${s.durationMinutes} min (${s.verified ? "verified" : "self-logged"})`,
    })),
  ]
    .sort((a, b) => b.timestamp.localeCompare(a.timestamp))
    .slice(0, 6);

  const activeQuests = await db
    .select()
    .from(quests)
    .where(and(eq(quests.userId, userId), eq(quests.status, "active")))
    .limit(6);

  const unreadNotifs = await db
    .select({ id: notifications.id })
    .from(notifications)
    .where(and(eq(notifications.userId, userId), eq(notifications.isRead, false)));

  // Capacity & context conflict check (Part 22)
  let activeCapacityAlert: string | null = null;
  const nearExam = upcomingExams.find((e) => {
    const days = (new Date(e.examDate).getTime() - Date.now()) / 86400000;
    return days >= 0 && days <= 7;
  });
  if (nearExam) {
    activeCapacityAlert = `Upcoming exam "${nearExam.title}" on ${nearExam.examDate.slice(0, 10)} (Readiness: ${nearExam.readinessPercent}%). Protect deep study blocks before taking on new side commitments.`;
  } else if (overdueTasks.length >= 3) {
    activeCapacityAlert = `You have ${overdueTasks.length} overdue tasks. Consider deferring or breaking down the heaviest one rather than adding new goals today.`;
  }

  let recommendedFocus = "Clarify one meaningful task or study block and move it to completion.";
  if (nearExam && nearExam.readinessPercent < 70) {
    recommendedFocus = `Prioritize "${nearExam.title}" syllabus review (${nearExam.readinessPercent}% ready) in a focused 45-minute session.`;
  } else if (whatMattersToday[0]) {
    recommendedFocus = `Start with "${whatMattersToday[0].title}" (${whatMattersToday[0].priority} priority) while your attention is freshest.`;
  } else if (activeQuests[0]) {
    recommendedFocus = `Explore quest "${activeQuests[0].title}" to build early momentum.`;
  }

  // Keep reference to timestamp unused lint free
  void nowIso;

  return {
    profile: profile ?? null,
    preferences: preferences ?? null,
    whatMattersToday,
    overdueTasks,
    upcomingDeadlines: upcomingDeadlines.slice(0, 6),
    fallingBehindGoals,
    recentAccomplishments,
    activeQuests,
    unreadNotificationsCount: unreadNotifs.length,
    recommendedFocus,
    activeCapacityAlert,
  };
}

export async function getFullAcademicAndCareerSnapshot(userId: string) {
  const db = getDb();
  const [subjects, exams, projects, userSkills, userHabits, recentXp] = await Promise.all([
    db.select().from(academicSubjects).where(eq(academicSubjects.userId, userId)),
    db.select().from(examinations).where(eq(examinations.userId, userId)),
    db.select().from(careerProjects).where(eq(careerProjects.userId, userId)),
    db.select().from(skills).where(eq(skills.userId, userId)),
    db.select().from(habits).where(eq(habits.userId, userId)),
    db.select().from(xpTransactions).where(eq(xpTransactions.userId, userId)).orderBy(desc(xpTransactions.createdAt)).limit(10),
  ]);

  return { subjects, exams, projects, skills: userSkills, habits: userHabits, recentXp };
}
