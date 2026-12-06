import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { memoryRecords } from "@/db/schema";
import { requireCurrentUser } from "@/server/auth/session";
import { embedText } from "@/server/ai/config";
import { upsertMemoryRecord } from "@/server/memory/engine";
import { handleApiError, jsonOk } from "@/server/http/response";
import { normalizeForHash, nowIso, sha256 } from "@/server/shared/utils";

const createMemorySchema = z.object({
  layer: z.enum(["long_term", "goal_pref", "event_summary"]).default("long_term"),
  category: z.string().min(2).max(60).default("personal"),
  content: z.string().min(4).max(800),
  importance: z.number().int().min(1).max(5).default(3),
});

const updateMemorySchema = z.object({
  id: z.string().min(3),
  content: z.string().min(4).max(800).optional(),
  category: z.string().min(2).max(60).optional(),
  importance: z.number().int().min(1).max(5).optional(),
});

export async function GET() {
  try {
    const user = await requireCurrentUser();
    const db = getDb();
    const memories = await db
      .select()
      .from(memoryRecords)
      .where(eq(memoryRecords.userId, user.id))
      .orderBy(desc(memoryRecords.updatedAt));
    return jsonOk({ memories });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireCurrentUser();
    const body = createMemorySchema.parse(await req.json());
    const embedding = await embedText(body.content);
    const result = await upsertMemoryRecord({
      userId: user.id,
      layer: body.layer,
      category: body.category,
      content: body.content,
      importance: body.importance,
      embedding,
    });
    return jsonOk(result, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireCurrentUser();
    const body = updateMemorySchema.parse(await req.json());
    const db = getDb();
    const [existing] = await db
      .select()
      .from(memoryRecords)
      .where(and(eq(memoryRecords.id, body.id), eq(memoryRecords.userId, user.id)))
      .limit(1);
    if (!existing) return jsonOk({ error: "Memory record not found" }, 404);

    const nextContent = body.content?.trim() ?? existing.content;
    const nextHash = sha256(`${existing.layer}:${normalizeForHash(nextContent)}`);
    await db
      .update(memoryRecords)
      .set({
        content: nextContent,
        normalizedHash: nextHash,
        category: body.category ?? existing.category,
        importance: body.importance ?? existing.importance,
        isUserEdited: true,
        updatedAt: nowIso(),
      })
      .where(and(eq(memoryRecords.id, body.id), eq(memoryRecords.userId, user.id)));

    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireCurrentUser();
    const url = new URL(req.url);
    const id = url.searchParams.get("id");
    if (!id) return jsonOk({ error: "Missing memory id" }, 400);
    const db = getDb();
    await db
      .delete(memoryRecords)
      .where(and(eq(memoryRecords.id, id), eq(memoryRecords.userId, user.id)));
    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
