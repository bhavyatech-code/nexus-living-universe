import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  aiConversations,
  aiMessages,
  goals,
  memoryRecords,
  systemEvents,
  userPreferences,
  userProfiles,
} from "@/db/schema";
import { newId, normalizeForHash, nowIso, safeJsonParse, sha256 } from "@/server/shared/utils";

export interface MemoryLayerContext {
  shortTermMessages: Array<{ role: string; content: string; createdAt: string }>;
  longTermMemories: Array<{ id: string; category: string; content: string; importance: number; score: number }>;
  goalsAndPreferences: {
    profileSummary: string;
    activeGoals: Array<{ id: string; title: string; horizon: string; progressPercent: number; targetDate: string | null }>;
    preferencesSummary: string;
    explicitGoalMemories: Array<{ id: string; content: string }>;
  };
  recentEvents: Array<{ eventType: string; entityType: string; payload: Record<string, unknown>; createdAt: string }>;
  historicalSummaries: Array<{ title: string; summary: string; lastMessageAt: string }>;
}

function tokenize(text: string): Set<string> {
  return new Set(
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter((t) => t.length > 2)
  );
}

export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || a.length !== b.length) return 0;
  let dot = 0;
  let normA = 0;
  let normB = 0;
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i];
    normA += a[i] * a[i];
    normB += b[i] * b[i];
  }
  const denom = Math.sqrt(normA) * Math.sqrt(normB);
  return denom === 0 ? 0 : dot / denom;
}

export function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const item of a) {
    if (b.has(item)) intersection++;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

export async function upsertMemoryRecord(params: {
  userId: string;
  layer: "long_term" | "goal_pref" | "event_summary";
  category: string;
  content: string;
  importance?: number;
  confidence?: number;
  sourceConversationId?: string;
  embedding?: number[];
}): Promise<{ id: string; deduplicated: boolean }> {
  const db = getDb();
  const trimmed = params.content.trim();
  const normalized = normalizeForHash(trimmed);
  const hash = sha256(`${params.layer}:${normalized}`);
  const now = nowIso();

  const existing = await db
    .select()
    .from(memoryRecords)
    .where(and(eq(memoryRecords.userId, params.userId), eq(memoryRecords.normalizedHash, hash)))
    .limit(1);

  if (existing.length > 0) {
    const rec = existing[0];
    await db
      .update(memoryRecords)
      .set({
        importance: Math.max(rec.importance, params.importance ?? 3),
        updatedAt: now,
      })
      .where(eq(memoryRecords.id, rec.id));
    return { id: rec.id, deduplicated: true };
  }

  // Near-duplicate check across existing memories in same layer
  const candidateTokens = tokenize(trimmed);
  const layerMemories = await db
    .select()
    .from(memoryRecords)
    .where(and(eq(memoryRecords.userId, params.userId), eq(memoryRecords.layer, params.layer)));

  for (const mem of layerMemories) {
    const sim = jaccardSimilarity(candidateTokens, tokenize(mem.content));
    if (sim >= 0.82) {
      await db
        .update(memoryRecords)
        .set({
          importance: Math.max(mem.importance, params.importance ?? 3),
          updatedAt: now,
        })
        .where(eq(memoryRecords.id, mem.id));
      return { id: mem.id, deduplicated: true };
    }
  }

  const id = newId("mem");
  await db.insert(memoryRecords).values({
    id,
    userId: params.userId,
    layer: params.layer,
    category: params.category,
    content: trimmed,
    normalizedHash: hash,
    importance: params.importance ?? 3,
    confidence: params.confidence ?? 0.85,
    sourceConversationId: params.sourceConversationId ?? null,
    embeddingJson: params.embedding ? JSON.stringify(params.embedding) : null,
    isUserEdited: false,
    createdAt: now,
    updatedAt: now,
  });

  return { id, deduplicated: false };
}

export async function retrieveFiveLayerContext(params: {
  userId: string;
  conversationId?: string;
  query: string;
  queryEmbedding?: number[];
}): Promise<MemoryLayerContext> {
  const db = getDb();

  // Layer 1: Short-term conversational window (last 10 turns)
  const shortTermRows = params.conversationId
    ? await db
        .select({
          role: aiMessages.role,
          content: aiMessages.content,
          createdAt: aiMessages.createdAt,
        })
        .from(aiMessages)
        .where(
          and(
            eq(aiMessages.conversationId, params.conversationId),
            eq(aiMessages.userId, params.userId)
          )
        )
        .orderBy(desc(aiMessages.createdAt))
        .limit(10)
    : [];

  // Layer 2: Long-term memory retrieval (semantic + lexical + importance)
  const allMemories = await db
    .select()
    .from(memoryRecords)
    .where(eq(memoryRecords.userId, params.userId));

  const queryTokens = tokenize(params.query);
  const scoredLongTerm = allMemories
    .filter((m) => m.layer === "long_term")
    .map((m) => {
      const memTokens = tokenize(m.content + " " + m.category);
      const lexical = jaccardSimilarity(queryTokens, memTokens);
      let semantic = 0;
      if (params.queryEmbedding && m.embeddingJson) {
        const vec = safeJsonParse<number[]>(m.embeddingJson, []);
        semantic = Math.max(0, cosineSimilarity(params.queryEmbedding, vec));
      }
      const importanceBoost = m.importance / 10;
      const score = semantic * 0.55 + lexical * 0.35 + importanceBoost * 0.25;
      return {
        id: m.id,
        category: m.category,
        content: m.content,
        importance: m.importance,
        score,
      };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);

  // Layer 3: Goals & Preferences
  const [profile] = await db
    .select()
    .from(userProfiles)
    .where(eq(userProfiles.userId, params.userId))
    .limit(1);
  const [prefs] = await db
    .select()
    .from(userPreferences)
    .where(eq(userPreferences.userId, params.userId))
    .limit(1);
  const activeGoals = await db
    .select({
      id: goals.id,
      title: goals.title,
      horizon: goals.horizon,
      progressPercent: goals.progressPercent,
      targetDate: goals.targetDate,
    })
    .from(goals)
    .where(and(eq(goals.userId, params.userId), eq(goals.status, "active")))
    .limit(10);

  const explicitGoalMemories = allMemories
    .filter((m) => m.layer === "goal_pref")
    .slice(0, 6)
    .map((m) => ({ id: m.id, content: m.content }));

  // Layer 4: Recent system events
  const eventRows = await db
    .select()
    .from(systemEvents)
    .where(eq(systemEvents.userId, params.userId))
    .orderBy(desc(systemEvents.createdAt))
    .limit(10);

  // Layer 5: Historical conversation summaries
  const convRows = await db
    .select({
      title: aiConversations.title,
      summary: aiConversations.summary,
      lastMessageAt: aiConversations.lastMessageAt,
    })
    .from(aiConversations)
    .where(eq(aiConversations.userId, params.userId))
    .orderBy(desc(aiConversations.lastMessageAt))
    .limit(5);

  const historicalSummaries = convRows.filter((c) => c.summary.trim().length > 0);

  const profileSummary = profile
    ? `${profile.academicStage} in ${profile.fieldOfStudy} (${profile.location}). Interests: ${safeJsonParse<string[]>(profile.interestsJson, []).join(", ")}. Active projects: ${profile.activeProjectsSummary || "none logged"}. Capacity: ${profile.availableHoursPerDay}h/day. Level ${profile.characterLevel} (${profile.totalXp} XP).`
    : "No profile configured.";

  const preferencesSummary = prefs
    ? `Mind Mode: ${prefs.independentMindMode}, Challenge Intensity: ${prefs.challengeIntensity}, Ask-Before-Answering: ${prefs.lyraAskBeforeAnswering}, Proactive Briefings: ${prefs.proactiveBriefingsEnabled}.`
    : "Default preferences.";

  return {
    shortTermMessages: shortTermRows.reverse(),
    longTermMemories: scoredLongTerm,
    goalsAndPreferences: {
      profileSummary,
      activeGoals,
      preferencesSummary,
      explicitGoalMemories,
    },
    recentEvents: eventRows.map((e) => ({
      eventType: e.eventType,
      entityType: e.entityType,
      payload: safeJsonParse<Record<string, unknown>>(e.payloadJson, {}),
      createdAt: e.createdAt,
    })),
    historicalSummaries,
  };
}
