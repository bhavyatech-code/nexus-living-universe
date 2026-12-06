import { beforeEach, describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { resetTestDb } from "@/db";
import { achievements, userProfiles, users } from "@/db/schema";
import { provisionNewUserUniverse } from "@/server/auth/provision";
import { awardXp, equipCosmetic, purchaseCosmetic } from "@/server/rpg/engine";
import { retrieveFiveLayerContext, upsertMemoryRecord } from "@/server/memory/engine";
import { newId, nowIso } from "@/server/shared/utils";

describe("RPG Progression, Economy & 5-Layer Memory", () => {
  let userId: string;

  beforeEach(async () => {
    const { db } = resetTestDb(":memory:");
    userId = newId("usr");
    const now = nowIso();
    await db.insert(users).values({
      id: userId,
      email: "rpg@nexus.test",
      passwordHash: "a:b",
      displayName: "Mira",
      createdAt: now,
      updatedAt: now,
    });
    await provisionNewUserUniverse({ userId, displayName: "Mira" });
  });

  it("awards verified XP atomically, prevents duplicates, and unlocks achievements", async () => {
    const first = await awardXp({
      userId,
      skillSlug: "artificial_intelligence",
      baseAmount: 110,
      sourceType: "study_session",
      sourceId: "stu_1",
      verificationType: "verified",
      reason: "Completed verified transformer study session",
      idempotencyKey: "k_study_1",
    });

    expect(first.duplicate).toBe(false);
    expect(first.awardedXp).toBe(110);
    expect(first.newLevel).toBeGreaterThanOrEqual(2);

    // Duplicate call with same idempotencyKey must award 0
    const dup = await awardXp({
      userId,
      skillSlug: "artificial_intelligence",
      baseAmount: 110,
      sourceType: "study_session",
      sourceId: "stu_1",
      verificationType: "verified",
      reason: "Duplicate retry",
      idempotencyKey: "k_study_1",
    });
    expect(dup.duplicate).toBe(true);
    expect(dup.awardedXp).toBe(0);

    // Self-reported XP is discounted to 60%
    const selfRep = await awardXp({
      userId,
      skillSlug: "consistency",
      baseAmount: 50,
      sourceType: "task",
      sourceId: "tsk_1",
      verificationType: "self_reported",
      reason: "Self-reported task",
      idempotencyKey: "k_task_1",
    });
    expect(selfRep.awardedXp).toBe(30);

    const db = resetTestDb(":memory:");
    void db;
  });

  it("unlocks verified_craft and first_starlight achievements and handles Treasury purchases", async () => {
    const { db } = resetTestDb(":memory:");
    const uid = newId("usr");
    const now = nowIso();
    await db.insert(users).values({
      id: uid,
      email: "shop@nexus.test",
      passwordHash: "a:b",
      displayName: "Kiran",
      createdAt: now,
      updatedAt: now,
    });
    await provisionNewUserUniverse({ userId: uid, displayName: "Kiran" });

    await awardXp({
      userId: uid,
      skillSlug: "programming",
      baseAmount: 120,
      sourceType: "project_shipped",
      sourceId: "prj_1",
      verificationType: "verified",
      reason: "Shipped verified project",
      idempotencyKey: "ship_1",
    });

    const achs = await db.select().from(achievements).where(eq(achievements.userId, uid));
    const codes = achs.map((a) => a.code);
    expect(codes).toContain("first_starlight");
    expect(codes).toContain("verified_craft");

    // Purchase cosmetic (initial 120 Lumina + 60 bonus = 180 Lumina; starlight_mantle costs 90)
    const purchase = await purchaseCosmetic(uid, "starlight_mantle");
    expect(purchase.nextBalance).toBe(90);

    await equipCosmetic(uid, "starlight_mantle");
    const [profile] = await db.select().from(userProfiles).where(eq(userProfiles.userId, uid));
    expect(profile.lyraCosmetic).toBe("starlight_mantle");

    // Cannot buy golden_astrolabe (140 Lumina) with 90 Lumina remaining
    await expect(purchaseCosmetic(uid, "golden_astrolabe")).rejects.toThrow(/Insufficient Lumina/);
  });

  it("deduplicates long-term memories and retrieves across 5 layers", async () => {
    const first = await upsertMemoryRecord({
      userId,
      layer: "long_term",
      category: "learning",
      content: "Prefers building small prototypes before reading lengthy textbooks.",
      importance: 4,
    });
    expect(first.deduplicated).toBe(false);

    // Near-duplicate phrasing should deduplicate
    const nearDup = await upsertMemoryRecord({
      userId,
      layer: "long_term",
      category: "learning",
      content: "Prefers building small prototypes before reading lengthy textbooks!",
      importance: 5,
    });
    expect(nearDup.deduplicated).toBe(true);
    expect(nearDup.id).toBe(first.id);

    const ctx = await retrieveFiveLayerContext({
      userId,
      query: "How should I learn transformers with prototypes?",
    });
    expect(ctx.longTermMemories.length).toBeGreaterThanOrEqual(1);
    expect(ctx.longTermMemories[0].content).toContain("prototypes");
  });
});
