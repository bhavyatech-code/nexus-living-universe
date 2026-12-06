import { and, eq, gt, isNull } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import { passwordResetTokens, sessions, users } from "@/db/schema";
import { generateSessionToken, hashPassword, hashToken } from "@/server/auth/crypto";
import { getClientIp, handleApiError, jsonOk } from "@/server/http/response";
import { writeAuditLog } from "@/server/security/audit";
import { checkRateLimit } from "@/server/security/rate-limit";
import { newId, nowIso } from "@/server/shared/utils";

const requestResetSchema = z.object({
  action: z.literal("request"),
  email: z.string().email(),
});

const confirmResetSchema = z.object({
  action: z.literal("confirm"),
  token: z.string().min(16),
  newPassword: z.string().min(8).max(128),
});

export async function POST(req: Request) {
  try {
    const ip = getClientIp(req);
    const rl = checkRateLimit(`pwreset:${ip}`, 8, 60_000);
    if (!rl.allowed) {
      return jsonOk({ error: "Too many reset requests. Wait a moment." }, 429);
    }

    const raw = await req.json();
    const db = getDb();

    if (raw?.action === "request") {
      const { email } = requestResetSchema.parse(raw);
      const [user] = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, email.trim().toLowerCase()))
        .limit(1);

      // In production with SMTP configured, email the token rather than returning it.
      // Here we generate and store the hashed reset token securely and report whether email delivery is configured.
      if (user) {
        const rawToken = generateSessionToken();
        const expiresAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
        await db.insert(passwordResetTokens).values({
          id: newId("rst"),
          userId: user.id,
          tokenHash: hashToken(rawToken),
          expiresAt,
          createdAt: nowIso(),
        });
        await writeAuditLog({
          userId: user.id,
          action: "password_reset_requested",
          targetType: "user",
          targetId: user.id,
        });
        return jsonOk({
          ok: true,
          message:
            "Reset token generated. Note: SMTP email delivery is not configured in this local environment; use the recovery token below for local verification.",
          localDevResetToken: process.env.NODE_ENV !== "production" ? rawToken : undefined,
        });
      }

      return jsonOk({
        ok: true,
        message: "If an account exists for that email, recovery instructions have been prepared.",
      });
    }

    const { token, newPassword } = confirmResetSchema.parse(raw);
    const now = nowIso();
    const [resetRec] = await db
      .select()
      .from(passwordResetTokens)
      .where(
        and(
          eq(passwordResetTokens.tokenHash, hashToken(token)),
          isNull(passwordResetTokens.usedAt),
          gt(passwordResetTokens.expiresAt, now)
        )
      )
      .limit(1);

    if (!resetRec) {
      return jsonOk({ error: "Invalid or expired recovery token" }, 400);
    }

    await db
      .update(users)
      .set({ passwordHash: hashPassword(newPassword), updatedAt: now })
      .where(eq(users.id, resetRec.userId));
    await db
      .update(passwordResetTokens)
      .set({ usedAt: now })
      .where(eq(passwordResetTokens.id, resetRec.id));
    await db.delete(sessions).where(eq(sessions.userId, resetRec.userId));

    await writeAuditLog({
      userId: resetRec.userId,
      action: "password_reset_completed",
      targetType: "user",
      targetId: resetRec.userId,
    });

    return jsonOk({ ok: true, message: "Password updated. Please sign in with your new password." });
  } catch (err) {
    return handleApiError(err);
  }
}
