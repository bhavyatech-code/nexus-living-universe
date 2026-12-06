import { and, asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { agentExecutionLogs, aiConversations, aiMessages } from "@/db/schema";
import { requireCurrentUser } from "@/server/auth/session";
import { handleApiError, jsonOk } from "@/server/http/response";

export async function GET(req: Request) {
  try {
    const user = await requireCurrentUser();
    const db = getDb();
    const url = new URL(req.url);
    const conversationId = url.searchParams.get("conversationId");

    if (conversationId) {
      const [conv] = await db
        .select()
        .from(aiConversations)
        .where(and(eq(aiConversations.id, conversationId), eq(aiConversations.userId, user.id)))
        .limit(1);
      if (!conv) return jsonOk({ error: "Conversation not found" }, 404);

      const messages = await db
        .select()
        .from(aiMessages)
        .where(and(eq(aiMessages.conversationId, conversationId), eq(aiMessages.userId, user.id)))
        .orderBy(asc(aiMessages.createdAt));

      return jsonOk({ conversation: conv, messages });
    }

    const [conversations, recentAgentLogs] = await Promise.all([
      db
        .select()
        .from(aiConversations)
        .where(eq(aiConversations.userId, user.id))
        .orderBy(desc(aiConversations.lastMessageAt))
        .limit(20),
      db
        .select()
        .from(agentExecutionLogs)
        .where(eq(agentExecutionLogs.userId, user.id))
        .orderBy(desc(agentExecutionLogs.createdAt))
        .limit(15),
    ]);

    return jsonOk({ conversations, recentAgentLogs });
  } catch (err) {
    return handleApiError(err);
  }
}
