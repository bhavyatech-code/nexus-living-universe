import fs from "node:fs";
import path from "node:path";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { uploadedDocuments } from "@/db/schema";
import { requireCurrentUser } from "@/server/auth/session";
import { handleApiError, jsonOk } from "@/server/http/response";
import { checkRateLimit } from "@/server/security/rate-limit";
import { newId, nowIso } from "@/server/shared/utils";

const ALLOWED_MIME_TYPES = new Set([
  "text/plain",
  "text/markdown",
  "text/csv",
  "application/json",
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "audio/webm",
  "audio/mpeg",
  "audio/wav",
]);

const MAX_BYTES = 5 * 1024 * 1024; // 5 MB

function getUploadRoot(): string {
  const dir = process.env.UPLOAD_DIR || "./data/uploads";
  return path.isAbsolute(dir) ? dir : path.resolve(process.cwd(), dir);
}

export async function GET(req: Request) {
  try {
    const user = await requireCurrentUser();
    const db = getDb();
    const downloadId = new URL(req.url).searchParams.get("downloadId");

    if (downloadId) {
      const [doc] = await db
        .select()
        .from(uploadedDocuments)
        .where(and(eq(uploadedDocuments.id, downloadId), eq(uploadedDocuments.userId, user.id)))
        .limit(1);
      if (!doc || !fs.existsSync(doc.storagePath)) {
        return jsonOk({ error: "File not found" }, 404);
      }
      const bytes = fs.readFileSync(doc.storagePath);
      return new Response(bytes, {
        headers: {
          "Content-Type": doc.mimeType,
          "Content-Disposition": `inline; filename="${doc.filename.replace(/[^a-zA-Z0-9._-]/g, "_")}"`,
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    const docs = await db
      .select({
        id: uploadedDocuments.id,
        filename: uploadedDocuments.filename,
        mimeType: uploadedDocuments.mimeType,
        sizeBytes: uploadedDocuments.sizeBytes,
        extractedText: uploadedDocuments.extractedText,
        aiSummary: uploadedDocuments.aiSummary,
        linkedLocation: uploadedDocuments.linkedLocation,
        createdAt: uploadedDocuments.createdAt,
      })
      .from(uploadedDocuments)
      .where(eq(uploadedDocuments.userId, user.id))
      .orderBy(desc(uploadedDocuments.createdAt));

    return jsonOk({ documents: docs });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireCurrentUser();
    const rl = checkRateLimit(`upload:${user.id}`, 12, 60_000);
    if (!rl.allowed) {
      return jsonOk({ error: "Upload rate limit reached." }, 429);
    }

    const formData = await req.formData();
    const file = formData.get("file");
    const linkedLocation = String(formData.get("linkedLocation") || "library");

    if (!(file instanceof File)) {
      return jsonOk({ error: "Missing file field" }, 400);
    }

    if (file.size <= 0 || file.size > MAX_BYTES) {
      return jsonOk({ error: "File size must be between 1 byte and 5 MB" }, 400);
    }

    const mimeType = file.type || "application/octet-stream";
    const safeExt = path.extname(file.name).toLowerCase();
    const inferredMime =
      mimeType === "application/octet-stream" && safeExt === ".md" ? "text/markdown" : mimeType;

    if (!ALLOWED_MIME_TYPES.has(inferredMime)) {
      return jsonOk({ error: `Unsupported file type: ${inferredMime}` }, 400);
    }

    const safeFilename = path.basename(file.name).replace(/[^a-zA-Z0-9._-]/g, "_");
    const id = newId("doc");
    const userDir = path.join(getUploadRoot(), user.id);
    fs.mkdirSync(userDir, { recursive: true });
    const storagePath = path.join(userDir, `${id}_${safeFilename}`);

    const buffer = Buffer.from(await file.arrayBuffer());
    fs.writeFileSync(storagePath, buffer);

    let extractedText = "";
    if (inferredMime.startsWith("text/") || inferredMime === "application/json") {
      extractedText = buffer.toString("utf8").slice(0, 15_000);
    }

    const db = getDb();
    await db.insert(uploadedDocuments).values({
      id,
      userId: user.id,
      filename: safeFilename,
      mimeType: inferredMime,
      sizeBytes: file.size,
      storagePath,
      extractedText,
      aiSummary: "",
      linkedLocation,
      createdAt: nowIso(),
    });

    return jsonOk(
      {
        id,
        filename: safeFilename,
        mimeType: inferredMime,
        sizeBytes: file.size,
        extractedTextPreview: extractedText.slice(0, 300),
      },
      201
    );
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireCurrentUser();
    const id = new URL(req.url).searchParams.get("id");
    if (!id) return jsonOk({ error: "Missing document id" }, 400);
    const db = getDb();
    const [doc] = await db
      .select()
      .from(uploadedDocuments)
      .where(and(eq(uploadedDocuments.id, id), eq(uploadedDocuments.userId, user.id)))
      .limit(1);
    if (!doc) return jsonOk({ error: "Not found" }, 404);
    if (fs.existsSync(doc.storagePath)) {
      fs.unlinkSync(doc.storagePath);
    }
    await db.delete(uploadedDocuments).where(eq(uploadedDocuments.id, doc.id));
    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
