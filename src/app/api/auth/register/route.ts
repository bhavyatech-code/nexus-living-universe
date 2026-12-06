import { eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { users } from "@/db/schema";
import { hashPassword } from "@/server/auth/crypto";
import { provisionNewUserUniverse } from "@/server/auth/provision";
import { createSessionForUser, setSessionCookie } from "@/server/auth/session";
import { getClientIp, handleApiError, jsonOk } from "@/server/http/response";
import { writeAuditLog } from "@/server/security/audit";
import { checkRateLimit } from "@/server/security/rate-limit";
import { newId, nowIso } from "@/server/shared/utils";

const registerSchema = z.object({
  email: z.string().email().max(180),
  password: z.string().min(8).max(128),
  displayName: z.string().min(2).max(60),
});

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`register:${ip}`, 10, 60_000);
    if (!rl.allowed) {
      return jsonOk({ error: "Too many registration attempts. Please try again shortly." }, 429);
    }

    const body = registerSchema.parse(await req.json());
    const email = body.email.trim().toLowerCase();
    const db = getDb();

    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);

    if (existing.length > 0) {
      return jsonOk({ error: "An account with this email already exists" }, 409);
    }

    const userId = newId("usr");
    const now = nowIso();
    await db.insert(users).values({
      id: userId,
      email,
      passwordHash: hashPassword(body.password),
      displayName: body.displayName.trim(),
      createdAt: now,
      updatedAt: now,
    });

    await provisionNewUserUniverse({ userId, displayName: body.displayName.trim() });
    const session = await createSessionForUser(userId, req.headers.get("user-agent"));
    await setSessionCookie(session.rawToken, session.expiresAt);
    await writeAuditLog({ userId, action: "user_registered", targetType: "user", targetId: userId });

    return jsonOk(
      {
        user: { id: userId, email, displayName: body.displayName.trim() },
      },
      201
    );
  } catch (err) {
    return handleApiError(err);
  }
}
