import { and, desc, eq, like, or } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { knowledgeNotes } from "@/db/schema";
import { requireCurrentUser } from "@/server/auth/session";
import { handleApiError, jsonOk } from "@/server/http/response";
import { awardXp } from "@/server/rpg/engine";
import { newId, nowIso, sanitizeExternalUrl } from "@/server/shared/utils";

const createNoteSchema = z.object({
  title: z.string().min(2).max(180),
  content: z.string().min(2).max(20_000),
  kind: z.enum(["note", "idea", "bookmark", "study_plan", "reflection"]).default("note"),
  tags: z.array(z.string().max(40)).max(12).default([]),
  subjectId: z.string().optional(),
  sourceUrl: z.string().max(400).default(""),
});

const reviewNoteSchema = z.object({
  id: z.string().min(3),
  action: z.enum(["review", "update"]),
  content: z.string().max(20_000).optional(),
  title: z.string().max(180).optional(),
});

export async function GET(req: Request) {
  try {
    const user = await requireCurrentUser();
    const db = getDb();
    const q = new URL(req.url).searchParams.get("q")?.trim();

    const rows = q
      ? await db
          .select()
          .from(knowledgeNotes)
          .where(
            and(
              eq(knowledgeNotes.userId, user.id),
              or(
                like(knowledgeNotes.title, `%${q}%`),
                like(knowledgeNotes.content, `%${q}%`),
                like(knowledgeNotes.tagsJson, `%${q}%`)
              )
            )
          )
          .orderBy(desc(knowledgeNotes.updatedAt))
      : await db
          .select()
          .from(knowledgeNotes)
          .where(eq(knowledgeNotes.userId, user.id))
          .orderBy(desc(knowledgeNotes.updatedAt));

    return jsonOk({ notes: rows });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireCurrentUser();
    const body = createNoteSchema.parse(await req.json());
    const db = getDb();
    const id = newId("nte");
    const now = nowIso();
    const nextReviewAt = new Date(Date.now() + 3 * 86400 * 1000).toISOString();

    await db.insert(knowledgeNotes).values({
      id,
      userId: user.id,
      title: body.title.trim(),
      content: body.content.trim(),
      kind: body.kind,
      tagsJson: JSON.stringify(body.tags),
      subjectId: body.subjectId ?? null,
      sourceUrl: body.sourceUrl ? sanitizeExternalUrl(body.sourceUrl) : "",
      nextReviewAt,
      reviewIntervalDays: 3,
      createdAt: now,
      updatedAt: now,
    });

    return jsonOk({ id }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireCurrentUser();
    const body = reviewNoteSchema.parse(await req.json());
    const db = getDb();

    const [note] = await db
      .select()
      .from(knowledgeNotes)
      .where(and(eq(knowledgeNotes.id, body.id), eq(knowledgeNotes.userId, user.id)))
      .limit(1);
    if (!note) return jsonOk({ error: "Note not found" }, 404);

    if (body.action === "review") {
      const nextInterval = Math.min(30, note.reviewIntervalDays * 2);
      const nextReviewAt = new Date(Date.now() + nextInterval * 86400 * 1000).toISOString();
      await db
        .update(knowledgeNotes)
        .set({
          reviewIntervalDays: nextInterval,
          nextReviewAt,
          updatedAt: nowIso(),
        })
        .where(eq(knowledgeNotes.id, note.id));

      await awardXp({
        userId: user.id,
        skillSlug: "intelligence",
        baseAmount: 20,
        sourceType: "spaced_revision",
        sourceId: note.id,
        verificationType: "verified",
        reason: `Completed spaced revision: ${note.title}`,
        idempotencyKey: `rev_${note.id}_${new Date().toISOString().slice(0, 10)}`,
      });
      return jsonOk({ ok: true, nextReviewAt, nextInterval });
    }

    await db
      .update(knowledgeNotes)
      .set({
        title: body.title?.trim() ?? note.title,
        content: body.content?.trim() ?? note.content,
        updatedAt: nowIso(),
      })
      .where(eq(knowledgeNotes.id, note.id));
    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireCurrentUser();
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return jsonOk({ error: "Missing note id" }, 400);
    const db = getDb();
    await db
      .delete(knowledgeNotes)
      .where(and(eq(knowledgeNotes.id, id), eq(knowledgeNotes.userId, user.id)));
    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
