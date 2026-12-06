import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import {
  intelligenceItems,
  intelligenceSources,
  userIntelligenceFeed,
} from "@/db/schema";
import { requireCurrentUser } from "@/server/auth/session";
import {
  promoteItemToOpportunity,
  refreshUserIntelligenceScores,
  syncWorldIntelligence,
} from "@/server/intelligence/ingest";
import { ensureDefaultIntelligenceSources } from "@/server/intelligence/sources";
import { handleApiError, jsonOk } from "@/server/http/response";
import { checkRateLimit } from "@/server/security/rate-limit";

const intelActionSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("sync") }),
  z.object({
    action: z.literal("bookmark"),
    itemId: z.string().min(3),
    isBookmarked: z.boolean(),
  }),
  z.object({
    action: z.literal("annotate"),
    itemId: z.string().min(3),
    annotation: z.string().max(1500),
  }),
  z.object({
    action: z.literal("dismiss"),
    itemId: z.string().min(3),
  }),
  z.object({
    action: z.literal("promote_opportunity"),
    itemId: z.string().min(3),
  }),
]);

export async function GET(req: Request) {
  try {
    const user = await requireCurrentUser();
    await ensureDefaultIntelligenceSources();
    const db = getDb();
    const url = new URL(req.url);
    const category = url.searchParams.get("category");
    const q = url.searchParams.get("q")?.toLowerCase().trim() || "";
    const bookmarkedOnly = url.searchParams.get("bookmarked") === "1";

    await refreshUserIntelligenceScores(user.id);

    const [sources, rows] = await Promise.all([
      db.select().from(intelligenceSources),
      db
        .select({
          item: intelligenceItems,
          feed: userIntelligenceFeed,
          sourceName: intelligenceSources.name,
          sourceReliability: intelligenceSources.reliabilityLevel,
        })
        .from(userIntelligenceFeed)
        .innerJoin(intelligenceItems, eq(userIntelligenceFeed.itemId, intelligenceItems.id))
        .innerJoin(intelligenceSources, eq(intelligenceItems.sourceId, intelligenceSources.id))
        .where(
          and(
            eq(userIntelligenceFeed.userId, user.id),
            eq(userIntelligenceFeed.isDismissed, false)
          )
        )
        .orderBy(desc(userIntelligenceFeed.relevanceScore), desc(intelligenceItems.publishedAt))
        .limit(80),
    ]);

    const filtered = rows.filter((r) => {
      if (category && category !== "all" && r.item.category !== category) return false;
      if (bookmarkedOnly && !r.feed.isBookmarked) return false;
      if (
        q &&
        !`${r.item.title} ${r.item.summary} ${r.sourceName} ${r.item.tagsJson}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });

    return jsonOk({
      sources,
      items: filtered.map((r) => ({
        ...r.item,
        sourceName: r.sourceName,
        sourceReliability: r.sourceReliability,
        relevanceScore: r.feed.relevanceScore,
        relevanceReasons: r.feed.relevanceReasonsJson,
        recommendedAction: r.feed.recommendedAction,
        isBookmarked: r.feed.isBookmarked,
        userAnnotation: r.feed.userAnnotation,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireCurrentUser();
    const body = intelActionSchema.parse(await req.json());
    const db = getDb();

    if (body.action === "sync") {
      const rl = checkRateLimit(`intel_sync:${user.id}`, 4, 60_000);
      if (!rl.allowed) {
        return jsonOk({ error: "Sync rate limit reached. Try again in a minute." }, 429);
      }
      const syncResult = await syncWorldIntelligence(user.id);
      return jsonOk(syncResult);
    }

    if (body.action === "bookmark") {
      await db
        .update(userIntelligenceFeed)
        .set({ isBookmarked: body.isBookmarked })
        .where(
          and(
            eq(userIntelligenceFeed.userId, user.id),
            eq(userIntelligenceFeed.itemId, body.itemId)
          )
        );
      return jsonOk({ ok: true });
    }

    if (body.action === "annotate") {
      await db
        .update(userIntelligenceFeed)
        .set({ userAnnotation: body.annotation })
        .where(
          and(
            eq(userIntelligenceFeed.userId, user.id),
            eq(userIntelligenceFeed.itemId, body.itemId)
          )
        );
      return jsonOk({ ok: true });
    }

    if (body.action === "dismiss") {
      await db
        .update(userIntelligenceFeed)
        .set({ isDismissed: true })
        .where(
          and(
            eq(userIntelligenceFeed.userId, user.id),
            eq(userIntelligenceFeed.itemId, body.itemId)
          )
        );
      return jsonOk({ ok: true });
    }

    const oppId = await promoteItemToOpportunity(user.id, body.itemId);
    return jsonOk({ ok: true, opportunityId: oppId }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
