import { and, asc, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import {
  academicSemesters,
  academicSubjects,
  examinations,
  studySessions,
} from "@/db/schema";
import { requireCurrentUser } from "@/server/auth/session";
import { handleApiError, jsonOk } from "@/server/http/response";
import { awardXp } from "@/server/rpg/engine";
import { emitSystemEvent } from "@/server/security/audit";
import { newId, nowIso } from "@/server/shared/utils";

const academicPostSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("semester"),
    name: z.string().min(2).max(80),
    termStart: z.string().optional(),
    termEnd: z.string().optional(),
  }),
  z.object({
    kind: z.literal("subject"),
    semesterId: z.string().optional(),
    code: z.string().min(2).max(24),
    name: z.string().min(2).max(120),
    credits: z.number().int().min(1).max(12).default(4),
    syllabusTopics: z.array(z.string().max(120)).max(30).default([]),
  }),
  z.object({
    kind: z.literal("exam"),
    subjectId: z.string().optional(),
    title: z.string().min(2).max(120),
    examDate: z.string().min(10).max(40),
    location: z.string().max(120).default(""),
    syllabusScope: z.string().max(400).default(""),
    readinessPercent: z.number().int().min(0).max(100).default(25),
  }),
  z.object({
    kind: z.literal("study_session"),
    subjectId: z.string().optional(),
    topic: z.string().min(2).max(160),
    durationMinutes: z.number().int().min(5).max(360),
    mode: z.enum(["deep_work", "revision", "practice"]).default("deep_work"),
    verified: z.boolean().default(false),
    notes: z.string().max(2000).default(""),
  }),
]);

const academicPatchSchema = z.object({
  kind: z.enum(["subject_mastery", "exam_readiness"]),
  id: z.string().min(3),
  percent: z.number().int().min(0).max(100),
  status: z.enum(["upcoming", "completed"]).optional(),
});

export async function GET() {
  try {
    const user = await requireCurrentUser();
    const db = getDb();
    const [semesters, subjects, exams, sessions] = await Promise.all([
      db.select().from(academicSemesters).where(eq(academicSemesters.userId, user.id)),
      db.select().from(academicSubjects).where(eq(academicSubjects.userId, user.id)),
      db
        .select()
        .from(examinations)
        .where(eq(examinations.userId, user.id))
        .orderBy(asc(examinations.examDate)),
      db
        .select()
        .from(studySessions)
        .where(eq(studySessions.userId, user.id))
        .orderBy(desc(studySessions.createdAt))
        .limit(25),
    ]);
    return jsonOk({ semesters, subjects, exams, sessions });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireCurrentUser();
    const body = academicPostSchema.parse(await req.json());
    const db = getDb();
    const now = nowIso();

    if (body.kind === "semester") {
      const id = newId("sem");
      await db.insert(academicSemesters).values({
        id,
        userId: user.id,
        name: body.name.trim(),
        termStart: body.termStart ?? null,
        termEnd: body.termEnd ?? null,
        isCurrent: true,
        createdAt: now,
      });
      return jsonOk({ id }, 201);
    }

    if (body.kind === "subject") {
      const id = newId("sub");
      await db.insert(academicSubjects).values({
        id,
        userId: user.id,
        semesterId: body.semesterId ?? null,
        code: body.code.trim().toUpperCase(),
        name: body.name.trim(),
        credits: body.credits,
        syllabusTopicsJson: JSON.stringify(
          body.syllabusTopics.map((t) => ({ title: t, mastered: false }))
        ),
        masteryPercent: 0,
        currentGrade: "",
        createdAt: now,
      });
      return jsonOk({ id }, 201);
    }

    if (body.kind === "exam") {
      const id = newId("exm");
      await db.insert(examinations).values({
        id,
        userId: user.id,
        subjectId: body.subjectId ?? null,
        title: body.title.trim(),
        examDate: body.examDate,
        location: body.location.trim(),
        syllabusScope: body.syllabusScope.trim(),
        readinessPercent: body.readinessPercent,
        status: "upcoming",
        createdAt: now,
      });
      await emitSystemEvent({
        userId: user.id,
        eventType: "exam_scheduled",
        source: "academics_api",
        entityType: "exam",
        entityId: id,
        payload: { title: body.title, examDate: body.examDate },
      });
      return jsonOk({ id }, 201);
    }

    // Study session
    const id = newId("stu");
    const startedAt = new Date(Date.now() - body.durationMinutes * 60_000).toISOString();
    await db.insert(studySessions).values({
      id,
      userId: user.id,
      subjectId: body.subjectId ?? null,
      topic: body.topic.trim(),
      durationMinutes: body.durationMinutes,
      mode: body.mode,
      verified: body.verified,
      notes: body.notes.trim(),
      startedAt,
      endedAt: now,
      createdAt: now,
    });

    const xpRes = await awardXp({
      userId: user.id,
      skillSlug: "intelligence",
      baseAmount: Math.min(80, Math.max(15, Math.round(body.durationMinutes * 1.2))),
      sourceType: "study_session",
      sourceId: id,
      verificationType: body.verified ? "verified" : "self_reported",
      reason: `Study session (${body.durationMinutes}m): ${body.topic}`,
      idempotencyKey: `study_${id}`,
    });

    await emitSystemEvent({
      userId: user.id,
      eventType: "study_session_logged",
      source: "academics_api",
      entityType: "study_session",
      entityId: id,
      payload: { topic: body.topic, durationMinutes: body.durationMinutes, verified: body.verified },
    });

    return jsonOk({ id, xpAwarded: xpRes.awardedXp }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireCurrentUser();
    const body = academicPatchSchema.parse(await req.json());
    const db = getDb();

    if (body.kind === "subject_mastery") {
      await db
        .update(academicSubjects)
        .set({ masteryPercent: body.percent })
        .where(and(eq(academicSubjects.id, body.id), eq(academicSubjects.userId, user.id)));
    } else {
      await db
        .update(examinations)
        .set({
          readinessPercent: body.percent,
          status: body.status ?? undefined,
        })
        .where(and(eq(examinations.id, body.id), eq(examinations.userId, user.id)));
    }

    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
