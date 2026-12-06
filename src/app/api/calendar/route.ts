import { and, asc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { calendarEvents } from "@/db/schema";
import { requireCurrentUser } from "@/server/auth/session";
import { handleApiError, jsonOk } from "@/server/http/response";
import { newId, nowIso } from "@/server/shared/utils";

const createEventSchema = z.object({
  title: z.string().min(2).max(160),
  description: z.string().max(800).default(""),
  startAt: z.string().min(10).max(40),
  endAt: z.string().min(10).max(40),
  category: z.string().min(2).max(40).default("focus"),
  linkedEntityType: z.string().optional(),
  linkedEntityId: z.string().optional(),
});

export async function GET() {
  try {
    const user = await requireCurrentUser();
    const db = getDb();
    const events = await db
      .select()
      .from(calendarEvents)
      .where(eq(calendarEvents.userId, user.id))
      .orderBy(asc(calendarEvents.startAt));
    return jsonOk({ events });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireCurrentUser();
    const body = createEventSchema.parse(await req.json());
    const db = getDb();
    const id = newId("cal");
    await db.insert(calendarEvents).values({
      id,
      userId: user.id,
      title: body.title.trim(),
      description: body.description.trim(),
      startAt: body.startAt,
      endAt: body.endAt,
      category: body.category,
      source: "nexus",
      linkedEntityType: body.linkedEntityType ?? null,
      linkedEntityId: body.linkedEntityId ?? null,
      createdAt: nowIso(),
    });
    return jsonOk({ id }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireCurrentUser();
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return jsonOk({ error: "Missing event id" }, 400);
    const db = getDb();
    await db
      .delete(calendarEvents)
      .where(and(eq(calendarEvents.id, id), eq(calendarEvents.userId, user.id)));
    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
