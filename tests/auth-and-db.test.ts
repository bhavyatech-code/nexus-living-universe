import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { resetTestDb } from "@/db";
import { quests, skills, tasks, users } from "@/db/schema";
import { hashPassword, verifyPassword } from "@/server/auth/crypto";
import { provisionNewUserUniverse } from "@/server/auth/provision";
import { createSessionForUser, getAuthUserFromToken } from "@/server/auth/session";
import { executeValidatedAiTool } from "@/server/ai/tools";
import { checkRateLimit, resetRateLimiterForTests } from "@/server/security/rate-limit";
import { newId, nowIso } from "@/server/shared/utils";

describe("Authentication, Provisioning & User Isolation", () => {
  beforeEach(() => {
    resetTestDb(":memory:");
    resetRateLimiterForTests();
  });

  it("hashes and verifies passwords safely with scrypt", () => {
    const hash = hashPassword("CelestialFox!2026");
    expect(hash).toContain(":");
    expect(verifyPassword("CelestialFox!2026", hash)).toBe(true);
    expect(verifyPassword("wrong-password", hash)).toBe(false);
  });

  it("provisions 10 core skills, starter quests, and resolves active sessions", async () => {
    const db = resetTestDb(":memory:").db;
    const userId = newId("usr");
    const now = nowIso();

    await db.insert(users).values({
      id: userId,
      email: "student@nexus.test",
      passwordHash: hashPassword("SecretPass123"),
      displayName: "Tara",
      createdAt: now,
      updatedAt: now,
    });

    await provisionNewUserUniverse({ userId, displayName: "Tara" });

    const userSkills = await db.select().from(skills).where(eq(skills.userId, userId));
    const userQuests = await db.select().from(quests).where(eq(quests.userId, userId));

    expect(userSkills).toHaveLength(10);
    expect(userQuests.length).toBeGreaterThanOrEqual(3);

    const session = await createSessionForUser(userId, "vitest");
    const authed = await getAuthUserFromToken(session.rawToken);
    expect(authed?.id).toBe(userId);
    expect(authed?.displayName).toBe("Tara");
  });

  it("enforces user isolation when modifying tasks or referencing goals", async () => {
    const db = resetTestDb(":memory:").db;
    const now = nowIso();
    const userA = newId("usr");
    const userB = newId("usr");

    await db.insert(users).values([
      { id: userA, email: "a@test.dev", passwordHash: "x:y", displayName: "A", createdAt: now, updatedAt: now },
      { id: userB, email: "b@test.dev", passwordHash: "x:y", displayName: "B", createdAt: now, updatedAt: now },
    ]);
    await provisionNewUserUniverse({ userId: userA, displayName: "A" });
    await provisionNewUserUniverse({ userId: userB, displayName: "B" });

    const resA = await executeValidatedAiTool(
      "create_task",
      { title: "User A private task", priority: "high", category: "ai" },
      { userId: userA, agentName: "PlannerAgent", allowMutations: true }
    );
    expect(resA.ok).toBe(true);

    const tasksB = await db.select().from(tasks).where(eq(tasks.userId, userB));
    expect(tasksB).toHaveLength(0);
  });

  it("enforces sliding-window rate limiting", () => {
    expect(checkRateLimit("ip:1", 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit("ip:1", 2, 60_000).allowed).toBe(true);
    const third = checkRateLimit("ip:1", 2, 60_000);
    expect(third.allowed).toBe(false);
    expect(third.retryAfterSeconds).toBeGreaterThan(0);
  });
});
