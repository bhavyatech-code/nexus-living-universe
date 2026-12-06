import { revokeCurrentSession, getCurrentUser } from "@/server/auth/session";
import { handleApiError, jsonOk } from "@/server/http/response";
import { writeAuditLog } from "@/server/security/audit";

export async function POST() {
  try {
    const user = await getCurrentUser();
    await revokeCurrentSession();
    if (user) {
      await writeAuditLog({ userId: user.id, action: "user_logged_out", targetType: "user", targetId: user.id });
    }
    return jsonOk({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
