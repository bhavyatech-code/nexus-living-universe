import { getDb } from "@/db";
import { intelligenceSources } from "@/db/schema";
import { getAiRuntimeStatus } from "@/server/ai/config";
import { jsonOk } from "@/server/http/response";

export async function GET() {
  const db = getDb();
  const sources = await db.select({ id: intelligenceSources.id }).from(intelligenceSources);
  const ai = getAiRuntimeStatus();
  return jsonOk({
    status: "ok",
    service: "NEXUS Living Universe",
    database: "connected",
    intelligenceSourcesConfigured: sources.length,
    ai,
    timestamp: new Date().toISOString(),
  });
}
