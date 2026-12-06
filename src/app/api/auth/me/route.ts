import { getCurrentUser, getFullUserContext } from "@/server/auth/session";
import { handleApiError, jsonOk } from "@/server/http/response";

export async function GET() {
  try {
    const authUser = await getCurrentUser();
    if (!authUser) {
      return jsonOk({ authenticated: false, user: null }, 200);
    }
    const ctx = await getFullUserContext(authUser.id);
    return jsonOk({ authenticated: true, ...ctx });
  } catch (err) {
    return handleApiError(err);
  }
}
