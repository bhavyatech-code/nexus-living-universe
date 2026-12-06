import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { careerProjects } from "@/db/schema";
import { requireCurrentUser } from "@/server/auth/session";
import { handleApiError, jsonOk } from "@/server/http/response";
import { awardXp } from "@/server/rpg/engine";
import { emitSystemEvent } from "@/server/security/audit";
import { newId, nowIso, sanitizeExternalUrl } from "@/server/shared/utils";

const createProjectSchema = z.object({
  title: z.string().min(2).max(140),
  description: z.string().max(1200).default(""),
  techStack: z.array(z.string().max(40)).max(15).default([]),
  status: z.enum(["ideation", "building", "shipped", "paused"]).default("building"),
  repoUrl: z.string().max(300).default(""),
  liveUrl: z.string().max(300).default(""),
  nextAction: z.string().max(240).default(""),
});

const updateProjectSchema = z.object({
  id: z.string().min(3),
  status: z.enum(["ideation", "building", "shipped", "paused"]).optional(),
  nextAction: z.string().max(240).optional(),
  milestones: z.array(z.object({ title: z.string(), done: z.boolean() })).optional(),
});

export async function GET() {
  try {
    const user = await requireCurrentUser();
    const db = getDb();
    const projects = await db
      .select()
      .from(careerProjects)
      .where(eq(careerProjects.userId, user.id))
      .orderBy(desc(careerProjects.updatedAt));
    return jsonOk({ projects });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireCurrentUser();
    const body = createProjectSchema.parse(await req.json());
    const db = getDb();
    const id = newId("prj");
    const now = nowIso();
    const cleanRepo = body.repoUrl ? sanitizeExternalUrl(body.repoUrl) : "";
    const cleanLive = body.liveUrl ? sanitizeExternalUrl(body.liveUrl) : "";

    await db.insert(careerProjects).values({
      id,
      userId: user.id,
      title: body.title.trim(),
      description: body.description.trim(),
      techStackJson: JSON.stringify(body.techStack),
      status: body.status,
      repoUrl: cleanRepo,
      liveUrl: cleanLive,
      milestonesJson: JSON.stringify([]),
      nextAction: body.nextAction.trim(),
      createdAt: now,
      updatedAt: now,
    });

    await emitSystemEvent({
      userId: user.id,
      eventType: "project_created",
      source: "career_api",
      entityType: "project",
      entityId: id,
      payload: { title: body.title, status: body.status },
    });

    return jsonOk({ id }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: Request) {
  try {
    const user = await requireCurrentUser();
    const body = updateProjectSchema.parse(await req.json());
    const db = getDb();

    const [proj] = await db
      .select()
      .from(careerProjects)
      .where(and(eq(careerProjects.id, body.id), eq(careerProjects.userId, user.id)))
      .limit(1);
    if (!proj) return jsonOk({ error: "Project not found" }, 404);

    const nextStatus = body.status ?? proj.status;
    await db
      .update(careerProjects)
      .set({
        status: nextStatus,
        nextAction: body.nextAction ?? proj.nextAction,
        milestonesJson: body.milestones ? JSON.stringify(body.milestones) : proj.milestonesJson,
        updatedAt: nowIso(),
      })
      .where(eq(careerProjects.id, proj.id));

    if (proj.status !== "shipped" && nextStatus === "shipped") {
      await awardXp({
        userId: user.id,
        skillSlug: "programming",
        baseAmount: 120,
        sourceType: "project_shipped",
        sourceId: proj.id,
        verificationType: proj.repoUrl || proj.liveUrl ? "verified" : "self_reported",
        reason: `Shipped project: ${proj.title}`,
        idempotencyKey: `ship_proj_${proj.id}`,
      });
    }

    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
