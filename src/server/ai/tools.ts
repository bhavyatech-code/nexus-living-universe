import { Type, type FunctionDeclaration } from "@google/genai";
import { and, desc, eq, like, or } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import {
  academicSubjects,
  agentExecutionLogs,
  examinations,
  goals,
  knowledgeNotes,
  opportunities,
  quests,
  studySessions,
  tasks,
} from "@/db/schema";
import { buildPersonalDashboardSummary } from "@/server/context/summary";
import { upsertMemoryRecord } from "@/server/memory/engine";
import { awardXp, unlockAchievement } from "@/server/rpg/engine";
import { emitSystemEvent } from "@/server/security/audit";
import { newId, nowIso } from "@/server/shared/utils";

export interface ToolExecutionContext {
  userId: string;
  conversationId?: string;
  agentName: string;
  allowMutations?: boolean;
}

export const LYRA_TOOL_DECLARATIONS: FunctionDeclaration[] = [
  {
    name: "create_task",
    description: "Create a real actionable task in the user's NEXUS task system.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING, description: "Clear, concise task title" },
        description: { type: Type.STRING, description: "Optional task context" },
        priority: { type: Type.STRING, enum: ["low", "medium", "high", "critical"] },
        category: { type: Type.STRING, description: "e.g. academics, ai, project, career, personal" },
        dueDate: { type: Type.STRING, description: "ISO date YYYY-MM-DD if applicable" },
        estimatedMinutes: { type: Type.NUMBER, description: "Realistic time estimate in minutes" },
        goalId: { type: Type.STRING, description: "Optional goal ID to link" },
      },
      required: ["title", "priority", "category"],
    },
  },
  {
    name: "update_goal",
    description: "Update progress percent or status of an existing goal owned by the user.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        goalId: { type: Type.STRING },
        progressPercent: { type: Type.NUMBER },
        status: { type: Type.STRING, enum: ["active", "paused", "completed"] },
      },
      required: ["goalId"],
    },
  },
  {
    name: "get_academic_progress",
    description: "Retrieve the user's current academic subjects, upcoming exams, and recent study sessions.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "create_study_session",
    description: "Log or schedule a study session for an academic subject or technical topic.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        topic: { type: Type.STRING },
        durationMinutes: { type: Type.NUMBER },
        subjectId: { type: Type.STRING },
        notes: { type: Type.STRING },
      },
      required: ["topic", "durationMinutes"],
    },
  },
  {
    name: "search_notes",
    description: "Search the user's personal knowledge vault notes, ideas, and study plans.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        query: { type: Type.STRING },
      },
      required: ["query"],
    },
  },
  {
    name: "generate_quest",
    description: "Create a personalized RPG quest linked to a meaningful real-world action.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        title: { type: Type.STRING },
        description: { type: Type.STRING },
        questType: { type: Type.STRING, enum: ["daily", "weekly", "challenge"] },
        skillSlug: {
          type: Type.STRING,
          enum: [
            "intelligence",
            "programming",
            "artificial_intelligence",
            "mathematics",
            "creativity",
            "communication",
            "entrepreneurship",
            "financial_literacy",
            "consistency",
            "problem_solving",
          ],
        },
        xpReward: { type: Type.NUMBER },
      },
      required: ["title", "description", "questType", "skillSlug"],
    },
  },
  {
    name: "record_achievement",
    description: "Record a genuine milestone achievement unlocked by verified user work.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        code: { type: Type.STRING },
        title: { type: Type.STRING },
        description: { type: Type.STRING },
        category: { type: Type.STRING },
      },
      required: ["code", "title", "description", "category"],
    },
  },
  {
    name: "summarize_progress",
    description: "Retrieve a structured summary of today's priorities, overdue items, deadlines, and recent wins.",
    parameters: {
      type: Type.OBJECT,
      properties: {},
    },
  },
  {
    name: "save_memory",
    description: "Persist an important, explicitly stated long-term user fact, goal, or preference.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        layer: { type: Type.STRING, enum: ["long_term", "goal_pref"] },
        category: { type: Type.STRING },
        content: { type: Type.STRING },
        importance: { type: Type.NUMBER },
      },
      required: ["layer", "category", "content"],
    },
  },
  {
    name: "create_participation_plan",
    description: "Attach a structured participation roadmap to a tracked opportunity.",
    parameters: {
      type: Type.OBJECT,
      properties: {
        opportunityId: { type: Type.STRING },
        worthwhileAssessment: { type: Type.STRING },
        projectIdeas: { type: Type.ARRAY, items: { type: Type.STRING } },
        requiredSkills: { type: Type.ARRAY, items: { type: Type.STRING } },
        prepSteps: { type: Type.ARRAY, items: { type: Type.STRING } },
      },
      required: ["opportunityId", "worthwhileAssessment", "prepSteps"],
    },
  },
];

const createTaskSchema = z.object({
  title: z.string().min(2).max(160),
  description: z.string().max(1000).optional(),
  priority: z.enum(["low", "medium", "high", "critical"]).default("medium"),
  category: z.string().min(1).max(60).default("general"),
  dueDate: z.string().max(40).optional(),
  estimatedMinutes: z.number().int().min(5).max(600).default(30),
  goalId: z.string().optional(),
});

const updateGoalSchema = z.object({
  goalId: z.string().min(3),
  progressPercent: z.number().int().min(0).max(100).optional(),
  status: z.enum(["active", "paused", "completed"]).optional(),
});

const studySessionSchema = z.object({
  topic: z.string().min(2).max(180),
  durationMinutes: z.number().int().min(5).max(480),
  subjectId: z.string().optional(),
  notes: z.string().max(2000).optional(),
});

const searchNotesSchema = z.object({
  query: z.string().min(1).max(120),
});

const generateQuestSchema = z.object({
  title: z.string().min(3).max(140),
  description: z.string().min(5).max(500),
  questType: z.enum(["daily", "weekly", "challenge"]).default("daily"),
  skillSlug: z.enum([
    "intelligence",
    "programming",
    "artificial_intelligence",
    "mathematics",
    "creativity",
    "communication",
    "entrepreneurship",
    "financial_literacy",
    "consistency",
    "problem_solving",
  ]),
  xpReward: z.number().int().min(20).max(120).default(50),
});

const recordAchievementSchema = z.object({
  code: z.string().min(3).max(60).regex(/^[a-z0-9_]+$/),
  title: z.string().min(3).max(100),
  description: z.string().min(5).max(300),
  category: z.string().min(2).max(50),
});

const saveMemorySchema = z.object({
  layer: z.enum(["long_term", "goal_pref"]),
  category: z.string().min(2).max(50),
  content: z.string().min(5).max(400),
  importance: z.number().int().min(1).max(5).default(3),
});

const participationPlanSchema = z.object({
  opportunityId: z.string().min(3),
  worthwhileAssessment: z.string().min(5).max(800),
  projectIdeas: z.array(z.string().max(200)).max(6).default([]),
  requiredSkills: z.array(z.string().max(80)).max(10).default([]),
  prepSteps: z.array(z.string().max(200)).min(1).max(15),
});

const MUTATING_TOOLS = new Set([
  "create_task",
  "update_goal",
  "create_study_session",
  "generate_quest",
  "record_achievement",
  "save_memory",
  "create_participation_plan",
]);

export async function executeValidatedAiTool(
  toolName: string,
  rawArgs: unknown,
  ctx: ToolExecutionContext
): Promise<{ ok: boolean; result: unknown }> {
  const started = Date.now();
  const db = getDb();

  if (MUTATING_TOOLS.has(toolName) && ctx.allowMutations === false) {
    const denied = { error: "Tool mutation blocked: explicit user permission required for this mode." };
    await db.insert(agentExecutionLogs).values({
      id: newId("alog"),
      userId: ctx.userId,
      conversationId: ctx.conversationId ?? null,
      agentName: ctx.agentName,
      toolName,
      inputJson: JSON.stringify(rawArgs ?? {}),
      outputJson: JSON.stringify(denied),
      permissionStatus: "denied",
      latencyMs: Date.now() - started,
      createdAt: nowIso(),
    });
    return { ok: false, result: denied };
  }

  let result: unknown;
  let ok = true;

  try {
    switch (toolName) {
      case "create_task": {
        const parsed = createTaskSchema.parse(rawArgs);
        if (parsed.goalId) {
          const [ownedGoal] = await db
            .select({ id: goals.id })
            .from(goals)
            .where(and(eq(goals.id, parsed.goalId), eq(goals.userId, ctx.userId)))
            .limit(1);
          if (!ownedGoal) {
            throw new Error("Referenced goal does not belong to current user");
          }
        }
        const id = newId("tsk");
        const now = nowIso();
        await db.insert(tasks).values({
          id,
          userId: ctx.userId,
          goalId: parsed.goalId ?? null,
          title: parsed.title,
          description: parsed.description ?? "",
          priority: parsed.priority,
          category: parsed.category,
          status: "todo",
          dueDate: parsed.dueDate ?? null,
          estimatedMinutes: parsed.estimatedMinutes,
          verificationType: "self_reported",
          createdAt: now,
          updatedAt: now,
        });
        await emitSystemEvent({
          userId: ctx.userId,
          eventType: "task_created",
          source: "lyra_tool",
          entityType: "task",
          entityId: id,
          payload: { title: parsed.title, priority: parsed.priority },
        });
        result = { taskId: id, title: parsed.title, status: "todo" };
        break;
      }

      case "update_goal": {
        const parsed = updateGoalSchema.parse(rawArgs);
        const [goal] = await db
          .select()
          .from(goals)
          .where(and(eq(goals.id, parsed.goalId), eq(goals.userId, ctx.userId)))
          .limit(1);
        if (!goal) throw new Error("Goal not found for user");
        const now = nowIso();
        await db
          .update(goals)
          .set({
            progressPercent: parsed.progressPercent ?? goal.progressPercent,
            status: parsed.status ?? goal.status,
            updatedAt: now,
          })
          .where(and(eq(goals.id, parsed.goalId), eq(goals.userId, ctx.userId)));
        result = {
          goalId: parsed.goalId,
          progressPercent: parsed.progressPercent ?? goal.progressPercent,
          status: parsed.status ?? goal.status,
        };
        break;
      }

      case "get_academic_progress": {
        const [subjects, exams, sessions] = await Promise.all([
          db.select().from(academicSubjects).where(eq(academicSubjects.userId, ctx.userId)),
          db.select().from(examinations).where(eq(examinations.userId, ctx.userId)),
          db
            .select()
            .from(studySessions)
            .where(eq(studySessions.userId, ctx.userId))
            .orderBy(desc(studySessions.createdAt))
            .limit(8),
        ]);
        result = { subjects, upcomingExams: exams, recentStudySessions: sessions };
        break;
      }

      case "create_study_session": {
        const parsed = studySessionSchema.parse(rawArgs);
        if (parsed.subjectId) {
          const [ownedSubj] = await db
            .select({ id: academicSubjects.id })
            .from(academicSubjects)
            .where(
              and(
                eq(academicSubjects.id, parsed.subjectId),
                eq(academicSubjects.userId, ctx.userId)
              )
            )
            .limit(1);
          if (!ownedSubj) throw new Error("Subject does not belong to user");
        }
        const now = nowIso();
        const id = newId("stu");
        await db.insert(studySessions).values({
          id,
          userId: ctx.userId,
          subjectId: parsed.subjectId ?? null,
          topic: parsed.topic,
          durationMinutes: parsed.durationMinutes,
          mode: "deep_work",
          verified: false,
          notes: parsed.notes ?? "",
          startedAt: now,
          endedAt: now,
          createdAt: now,
        });
        await awardXp({
          userId: ctx.userId,
          skillSlug: "intelligence",
          baseAmount: Math.min(50, Math.round(parsed.durationMinutes / 2)),
          sourceType: "study_session",
          sourceId: id,
          verificationType: "self_reported",
          reason: `Logged study session: ${parsed.topic}`,
          idempotencyKey: `study_${id}`,
        });
        result = { studySessionId: id, topic: parsed.topic, durationMinutes: parsed.durationMinutes };
        break;
      }

      case "search_notes": {
        const parsed = searchNotesSchema.parse(rawArgs);
        const pattern = `%${parsed.query}%`;
        const matches = await db
          .select({
            id: knowledgeNotes.id,
            title: knowledgeNotes.title,
            kind: knowledgeNotes.kind,
            content: knowledgeNotes.content,
            updatedAt: knowledgeNotes.updatedAt,
          })
          .from(knowledgeNotes)
          .where(
            and(
              eq(knowledgeNotes.userId, ctx.userId),
              or(like(knowledgeNotes.title, pattern), like(knowledgeNotes.content, pattern))
            )
          )
          .limit(8);
        result = { count: matches.length, notes: matches };
        break;
      }

      case "generate_quest": {
        const parsed = generateQuestSchema.parse(rawArgs);
        const id = newId("qst");
        const now = nowIso();
        await db.insert(quests).values({
          id,
          userId: ctx.userId,
          title: parsed.title,
          description: parsed.description,
          questType: parsed.questType,
          category: "ai_guided",
          targetCount: 1,
          currentCount: 0,
          xpReward: parsed.xpReward,
          luminaReward: Math.round(parsed.xpReward * 0.4),
          skillSlug: parsed.skillSlug,
          verificationType: "self_reported",
          status: "active",
          createdAt: now,
        });
        result = { questId: id, title: parsed.title, skillSlug: parsed.skillSlug };
        break;
      }

      case "record_achievement": {
        const parsed = recordAchievementSchema.parse(rawArgs);
        const unlocked = await unlockAchievement({
          userId: ctx.userId,
          code: parsed.code,
          title: parsed.title,
          description: parsed.description,
          category: parsed.category,
        });
        result = { unlocked, code: parsed.code, title: parsed.title };
        break;
      }

      case "summarize_progress": {
        result = await buildPersonalDashboardSummary(ctx.userId);
        break;
      }

      case "save_memory": {
        const parsed = saveMemorySchema.parse(rawArgs);
        const res = await upsertMemoryRecord({
          userId: ctx.userId,
          layer: parsed.layer,
          category: parsed.category,
          content: parsed.content,
          importance: parsed.importance,
          sourceConversationId: ctx.conversationId,
        });
        result = res;
        break;
      }

      case "create_participation_plan": {
        const parsed = participationPlanSchema.parse(rawArgs);
        const [opp] = await db
          .select()
          .from(opportunities)
          .where(
            and(
              eq(opportunities.id, parsed.opportunityId),
              eq(opportunities.userId, ctx.userId)
            )
          )
          .limit(1);
        if (!opp) throw new Error("Opportunity not found");
        const plan = {
          worthwhileAssessment: parsed.worthwhileAssessment,
          projectIdeas: parsed.projectIdeas,
          requiredSkills: parsed.requiredSkills,
          prepSteps: parsed.prepSteps,
          updatedAt: nowIso(),
        };
        await db
          .update(opportunities)
          .set({
            participationPlanJson: JSON.stringify(plan),
            updatedAt: nowIso(),
          })
          .where(eq(opportunities.id, opp.id));
        result = { opportunityId: opp.id, plan };
        break;
      }

      default:
        ok = false;
        result = { error: `Unknown or unpermitted tool: ${toolName}` };
    }
  } catch (err) {
    ok = false;
    result = { error: err instanceof Error ? err.message : "Tool validation error" };
  }

  await db.insert(agentExecutionLogs).values({
    id: newId("alog"),
    userId: ctx.userId,
    conversationId: ctx.conversationId ?? null,
    agentName: ctx.agentName,
    toolName,
    inputJson: JSON.stringify(rawArgs ?? {}),
    outputJson: JSON.stringify(result),
    permissionStatus: ok ? "allowed" : "error",
    latencyMs: Date.now() - started,
    createdAt: nowIso(),
  });

  return { ok, result };
}
