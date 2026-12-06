import { z } from "zod";
import { requireCurrentUser } from "@/server/auth/session";
import { runLyraConversation } from "@/server/ai/orchestrator";
import { handleApiError, jsonOk } from "@/server/http/response";
import { checkRateLimit } from "@/server/security/rate-limit";

const attachmentSchema = z.object({
  kind: z.enum(["image", "document", "audio"]),
  mimeType: z.string().min(1).max(120),
  name: z.string().min(1).max(200),
  base64Data: z.string().max(6_000_000).optional(),
  extractedText: z.string().max(50_000).optional(),
});

const chatSchema = z.object({
  conversationId: z.string().optional(),
  message: z.string().min(1).max(8000),
  locationContext: z.string().max(40).optional(),
  mindMode: z.enum(["explore", "challenge", "reflect"]).optional(),
  allowToolMutations: z.boolean().optional(),
  attachments: z.array(attachmentSchema).max(4).optional(),
});

export async function POST(req: Request) {
  try {
    const user = await requireCurrentUser();
    const rl = checkRateLimit(`lyra:${user.id}`, 30, 60_000);
    if (!rl.allowed) {
      return jsonOk(
        { error: `Rate limit reached. Try again in ${rl.retryAfterSeconds}s.` },
        429
      );
    }

    const body = chatSchema.parse(await req.json());
    const result = await runLyraConversation({
      userId: user.id,
      conversationId: body.conversationId,
      message: body.message,
      locationContext: body.locationContext,
      mindMode: body.mindMode,
      allowToolMutations: body.allowToolMutations,
      attachments: body.attachments,
    });

    return jsonOk(result);
  } catch (err) {
    return handleApiError(err);
  }
}
