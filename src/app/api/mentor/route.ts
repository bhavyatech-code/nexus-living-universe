import { desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { mentorBriefings } from "@/db/schema";
import { requireCurrentUser } from "@/server/auth/session";
import { generateMentorBriefing } from "@/server/intelligence/mentor";
import { handleApiError, jsonOk } from "@/server/http/response";

const briefingReqSchema = z.object({
  cadence: z.enum(["daily", "weekly", "monthly"]).default("daily"),
});

export async function GET() {
  try {
    const user = await requireCurrentUser();
    const db = getDb();
    const briefings = await db
      .select()
      .from(mentorBriefings)
      .where(eq(mentorBriefings.userId, user.id))
      .orderBy(desc(mentorBriefings.createdAt))
      .limit(10);
    return jsonOk({ briefings });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireCurrentUser();
    const body = briefingReqSchema.parse(await req.json());
    const briefing = await generateMentorBriefing(user.id, body.cadence);
    return jsonOk({ briefing }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
