import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  careerProjects,
  goals,
  intelligenceItems,
  intelligenceSources,
  journalEntries,
  mentorBriefings,
  opportunities,
  studySessions,
  tasks,
  userIntelligenceFeed,
} from "@/db/schema";
import { buildPersonalDashboardSummary } from "@/server/context/summary";
import { getAiRuntimeStatus, getGeminiClient } from "@/server/ai/config";
import { newId, nowIso, safeJsonParse, todayDateStr } from "@/server/shared/utils";

export interface MentorBriefingPayload {
  cadence: "daily" | "weekly" | "monthly";
  generatedAt: string;
  aiEnhanced: boolean;
  topDevelopments: Array<{
    title: string;
    source: string;
    url: string;
    publishedAt: string;
    lastVerifiedAt: string;
    whyItMatters: string;
    recommendedAction: string;
  }>;
  opportunitiesSpotlight: Array<{
    id: string;
    name: string;
    category: string;
    status: string;
    deadlineAt: string | null;
  }>;
  strategicRecommendation: string;
  avoidToday: string;
  evidenceSummary: string;
}

export async function generateMentorBriefing(
  userId: string,
  cadence: "daily" | "weekly" | "monthly" = "daily"
): Promise<MentorBriefingPayload> {
  const db = getDb();
  const dashboard = await buildPersonalDashboardSummary(userId);

  const feedRows = await db
    .select({
      item: intelligenceItems,
      feed: userIntelligenceFeed,
      sourceName: intelligenceSources.name,
    })
    .from(userIntelligenceFeed)
    .innerJoin(intelligenceItems, eq(userIntelligenceFeed.itemId, intelligenceItems.id))
    .innerJoin(intelligenceSources, eq(intelligenceItems.sourceId, intelligenceSources.id))
    .where(and(eq(userIntelligenceFeed.userId, userId), eq(userIntelligenceFeed.isDismissed, false)))
    .orderBy(desc(userIntelligenceFeed.relevanceScore))
    .limit(5);

  const activeOpportunities = await db
    .select()
    .from(opportunities)
    .where(eq(opportunities.userId, userId))
    .orderBy(desc(opportunities.updatedAt))
    .limit(4);

  const [doneTasks, sessions, projects, reflections] = await Promise.all([
    db.select().from(tasks).where(and(eq(tasks.userId, userId), eq(tasks.status, "done"))).limit(20),
    db.select().from(studySessions).where(eq(studySessions.userId, userId)).limit(20),
    db.select().from(careerProjects).where(eq(careerProjects.userId, userId)).limit(10),
    db
      .select()
      .from(journalEntries)
      .where(and(eq(journalEntries.userId, userId), eq(journalEntries.excludeFromAiAnalysis, false)))
      .limit(10),
  ]);

  const totalStudyMinutes = sessions.reduce((acc, s) => acc + s.durationMinutes, 0);
  const evidenceSummary = `${doneTasks.length} completed tasks, ${sessions.length} study sessions (${totalStudyMinutes} min), ${projects.length} tracked engineering projects, and ${reflections.length} AI-visible reflections.`;

  let strategicRecommendation = dashboard.recommendedFocus;
  let avoidToday =
    dashboard.overdueTasks.length >= 2
      ? "Avoid starting brand-new side projects before clearing or intentionally deferring overdue priorities."
      : "Avoid passive scrolling across disconnected feeds without turning one insight into a concrete question or note.";

  let aiEnhanced = false;
  const aiStatus = getAiRuntimeStatus();
  const client = getGeminiClient();

  if (aiStatus.configured && client) {
    try {
      const prompt = `Provide a concise ${cadence} mentor briefing synthesis in JSON with keys "strategicRecommendation" and "avoidToday" (2 sentences max each).
User Snapshot:
- Today's priorities: ${JSON.stringify(dashboard.whatMattersToday)}
- Overdue: ${JSON.stringify(dashboard.overdueTasks)}
- Capacity alert: ${dashboard.activeCapacityAlert ?? "None"}
- Evidence: ${evidenceSummary}
- Top external items: ${JSON.stringify(feedRows.map((r) => ({ title: r.item.title, category: r.item.category })))}
Be honest, calm, non-hyped, and protect time for rest and independent thinking.`;
      const res = await client.models.generateContent({
        model: aiStatus.fastModel,
        contents: prompt,
        config: { responseMimeType: "application/json" },
      });
      const parsed = safeJsonParse<{ strategicRecommendation?: string; avoidToday?: string }>(
        res.text,
        {}
      );
      if (parsed.strategicRecommendation) strategicRecommendation = parsed.strategicRecommendation;
      if (parsed.avoidToday) avoidToday = parsed.avoidToday;
      aiEnhanced = true;
    } catch {
      // Keep deterministic database-grounded recommendation on API error
    }
  }

  const payload: MentorBriefingPayload = {
    cadence,
    generatedAt: nowIso(),
    aiEnhanced,
    topDevelopments: feedRows.map((r) => ({
      title: r.item.title,
      source: r.sourceName,
      url: r.item.url,
      publishedAt: r.item.publishedAt,
      lastVerifiedAt: r.item.lastVerifiedAt,
      whyItMatters: safeJsonParse<string[]>(r.feed.relevanceReasonsJson, []).join(" • "),
      recommendedAction: r.feed.recommendedAction,
    })),
    opportunitiesSpotlight: activeOpportunities.map((o) => ({
      id: o.id,
      name: o.name,
      category: o.category,
      status: o.status,
      deadlineAt: o.deadlineAt,
    })),
    strategicRecommendation,
    avoidToday,
    evidenceSummary,
  };

  await db.insert(mentorBriefings).values({
    id: newId("brf"),
    userId,
    cadence,
    briefingDate: todayDateStr(),
    contentJson: JSON.stringify(payload),
    createdAt: nowIso(),
  });

  // Unused import guard
  void goals;

  return payload;
}
