import { getDb } from "@/db";
import { auditLogs, systemEvents, notifications } from "@/db/schema";
import { newId, nowIso } from "@/server/shared/utils";

export async function writeAuditLog(params: {
  userId?: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  metadata?: Record<string, unknown>;
}) {
  const db = getDb();
  await db.insert(auditLogs).values({
    id: newId("aud"),
    userId: params.userId ?? null,
    action: params.action,
    targetType: params.targetType,
    targetId: params.targetId ?? null,
    metadataJson: JSON.stringify(params.metadata ?? {}),
    createdAt: nowIso(),
  });
}

export async function emitSystemEvent(params: {
  userId: string;
  eventType: string;
  source: string;
  entityType: string;
  entityId: string;
  payload?: Record<string, unknown>;
  idempotencyKey?: string;
}) {
  const db = getDb();
  const now = nowIso();
  const key =
    params.idempotencyKey ??
    `${params.userId}:${params.eventType}:${params.entityType}:${params.entityId}:${now.slice(0, 16)}`;

  try {
    await db
      .insert(systemEvents)
      .values({
        id: newId("evt"),
        userId: params.userId,
        eventType: params.eventType,
        source: params.source,
        entityType: params.entityType,
        entityId: params.entityId,
        payloadJson: JSON.stringify(params.payload ?? {}),
        idempotencyKey: key,
        processingStatus: "processed",
        processedAt: now,
        createdAt: now,
      })
      .onConflictDoNothing();
  } catch {
    // Idempotent duplicate event safely ignored
  }
}

export async function createNotification(params: {
  userId: string;
  title: string;
  body: string;
  category?: string;
  priority?: "low" | "normal" | "high";
  actionUrl?: string;
}) {
  const db = getDb();
  await db.insert(notifications).values({
    id: newId("notif"),
    userId: params.userId,
    title: params.title,
    body: params.body,
    category: params.category ?? "system",
    priority: params.priority ?? "normal",
    actionUrl: params.actionUrl ?? null,
    isRead: false,
    createdAt: nowIso(),
  });
}
