import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { verifyPassword } from "@/server/auth/crypto";
import { createSessionForUser, setSessionCookie } from "@/server/auth/session";
import { getClientIp, handleApiError, jsonOk } from "@/server/http/response";
import { writeAuditLog } from "@/server/security/audit";
import { checkRateLimit } from "@/server/security/rate-limit";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`login:${ip}`, 15, 60_000);
    if (!rl.allowed) {
      return jsonOk({ error: "Too many login attempts. Please wait a minute." }, 429);
    }

    const body = loginSchema.parse(await req.json());
    const email = body.email.trim().toLowerCase();
    const db = getDb();

    const [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!user || !verifyPassword(body.password, user.passwordHash)) {
      return jsonOk({ error: "Invalid email or password" }, 401);
    }

    const session = await createSessionForUser(user.id, req.headers.get("user-agent"));
    await setSessionCookie(session.rawToken, session.expiresAt);
    await writeAuditLog({ userId: user.id, action: "user_logged_in", targetType: "user", targetId: user.id });

    return jsonOk({
      user: { id: user.id, email: user.email, displayName: user.displayName },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
