import { and, eq, gte, sql } from "drizzle-orm";
import { getDb, getSqlite } from "@/db";
import {
  achievements,
  cosmeticUnlocks,
  currencyTransactions,
  skills,
  userProfiles,
  xpTransactions,
} from "@/db/schema";
import { newId, nowIso } from "@/server/shared/utils";
import { emitSystemEvent } from "@/server/security/audit";

export const CORE_SKILLS = [
  { slug: "intelligence", name: "Intelligence", category: "Cognitive" },
  { slug: "programming", name: "Programming", category: "Technical" },
  { slug: "artificial_intelligence", name: "Artificial Intelligence", category: "Technical" },
  { slug: "mathematics", name: "Mathematics", category: "Cognitive" },
  { slug: "creativity", name: "Creativity", category: "Creative" },
  { slug: "communication", name: "Communication", category: "Professional" },
  { slug: "entrepreneurship", name: "Entrepreneurship", category: "Strategic" },
  { slug: "financial_literacy", name: "Financial Literacy", category: "Strategic" },
  { slug: "consistency", name: "Consistency", category: "Personal" },
  { slug: "problem_solving", name: "Problem Solving", category: "Technical" },
] as const;

export const COSMETIC_CATALOG = [
  {
    itemCode: "astral_default",
    itemName: "Astral Veil (Default)",
    itemType: "lyra_cosmetic",
    costLumina: 0,
    description: "LYRA's natural silver-lavender starlight fur and twilight markings.",
  },
  {
    itemCode: "starlight_mantle",
    itemName: "Starlight Mantle",
    itemType: "lyra_cosmetic",
    costLumina: 90,
    description: "A flowing periwinkle nebula cloak woven with constellations.",
  },
  {
    itemCode: "golden_astrolabe",
    itemName: "Golden Astrolabe Halo",
    itemType: "lyra_cosmetic",
    costLumina: 140,
    description: "Orbiting muted-gold celestial rings attuned to deep strategic focus.",
  },
  {
    itemCode: "aurora_tails",
    itemName: "Aurora Mint Plume",
    itemType: "lyra_cosmetic",
    costLumina: 180,
    description: "Soft mint and pale-aqua aurora trails radiating from LYRA's tail.",
  },
  {
    itemCode: "starlight_dawn",
    itemName: "Celestial Sanctuary (Default)",
    itemType: "sanctuary_theme",
    costLumina: 0,
    description: "Deep midnight sky bathed in lavender and pale aqua starlight.",
  },
  {
    itemCode: "rose_observatory",
    itemName: "Dusty Rose Dawn",
    itemType: "sanctuary_theme",
    costLumina: 110,
    description: "Warm dusty-pink horizon light blended with cream and gold accents.",
  },
  {
    itemCode: "emerald_glade",
    itemName: "Moonlit Mint Glade",
    itemType: "sanctuary_theme",
    costLumina: 150,
    description: "Tranquil soft-mint luminescence across floating sanctuary arches.",
  },
] as const;

export function levelFromXp(totalXp: number): number {
  return Math.max(1, Math.floor(Math.sqrt(Math.max(0, totalXp) / 80)) + 1);
}

export function xpNeededForLevel(level: number): number {
  if (level <= 1) return 0;
  return (level - 1) * (level - 1) * 80;
}

export interface AwardXpInput {
  userId: string;
  skillSlug: string;
  baseAmount: number;
  sourceType: string;
  sourceId: string;
  verificationType: "verified" | "self_reported";
  reason: string;
  idempotencyKey: string;
  luminaBonus?: number;
}

/**
 * Awards XP and optional Lumina atomically while enforcing:
 * 1. Idempotency (no duplicate XP for the same event).
 * 2. Verification weighting (verified actions receive 100%, self-reported capped at 60% and daily self-report cap).
 */
export async function awardXp(input: AwardXpInput): Promise<{
  awardedXp: number;
  awardedLumina: number;
  newLevel: number;
  duplicate: boolean;
}> {
  const db = getDb();
  const existing = await db
    .select({ id: xpTransactions.id })
    .from(xpTransactions)
    .where(eq(xpTransactions.idempotencyKey, input.idempotencyKey))
    .limit(1);

  if (existing.length > 0) {
    const [profile] = await db
      .select({ characterLevel: userProfiles.characterLevel })
      .from(userProfiles)
      .where(eq(userProfiles.userId, input.userId))
      .limit(1);
    return {
      awardedXp: 0,
      awardedLumina: 0,
      newLevel: profile?.characterLevel ?? 1,
      duplicate: true,
    };
  }

  let effectiveXp = Math.max(1, Math.round(input.baseAmount));
  if (input.verificationType === "self_reported") {
    effectiveXp = Math.max(5, Math.round(effectiveXp * 0.6));
    const startOfDay = new Date().toISOString().slice(0, 10) + "T00:00:00.000Z";
    const dailyRows = await db
      .select({ total: sql<number>`coalesce(sum(${xpTransactions.amount}), 0)` })
      .from(xpTransactions)
      .where(
        and(
          eq(xpTransactions.userId, input.userId),
          eq(xpTransactions.verificationType, "self_reported"),
          gte(xpTransactions.createdAt, startOfDay)
        )
      );
    const todaySelfXp = Number(dailyRows[0]?.total ?? 0);
    if (todaySelfXp >= 220) {
      effectiveXp = Math.min(effectiveXp, 5); // Diminishing returns to encourage verified milestones
    }
  }

  const effectiveLumina =
    input.luminaBonus !== undefined
      ? input.luminaBonus
      : Math.max(4, Math.round(effectiveXp * (input.verificationType === "verified" ? 0.5 : 0.25)));

  const now = nowIso();
  const sqlite = getSqlite();

  let resultingLevel = 1;

  const tx = sqlite.transaction(() => {
    const profileRow = sqlite
      .prepare("SELECT total_xp, lumina_balance, lyra_bond_xp FROM user_profiles WHERE user_id = ?")
      .get(input.userId) as
      | { total_xp: number; lumina_balance: number; lyra_bond_xp: number }
      | undefined;

    if (!profileRow) {
      throw new Error("User profile missing");
    }

    const nextTotalXp = profileRow.total_xp + effectiveXp;
    resultingLevel = levelFromXp(nextTotalXp);
    const nextLumina = profileRow.lumina_balance + effectiveLumina;
    const nextBondXp = profileRow.lyra_bond_xp + Math.max(3, Math.round(effectiveXp / 4));
    const nextBondLevel = levelFromXp(nextBondXp);

    sqlite
      .prepare(
        `INSERT INTO xp_transactions (id, user_id, skill_slug, amount, source_type, source_id, verification_type, idempotency_key, reason, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        newId("xp"),
        input.userId,
        input.skillSlug,
        effectiveXp,
        input.sourceType,
        input.sourceId,
        input.verificationType,
        input.idempotencyKey,
        input.reason,
        now
      );

    sqlite
      .prepare(
        `UPDATE user_profiles
         SET total_xp = ?, character_level = ?, lumina_balance = ?, lyra_bond_xp = ?, lyra_bond_level = ?, updated_at = ?
         WHERE user_id = ?`
      )
      .run(nextTotalXp, resultingLevel, nextLumina, nextBondXp, nextBondLevel, now, input.userId);

    const skillRow = sqlite
      .prepare("SELECT id, xp FROM skills WHERE user_id = ? AND slug = ?")
      .get(input.userId, input.skillSlug) as { id: string; xp: number } | undefined;

    if (skillRow) {
      const nextSkillXp = skillRow.xp + effectiveXp;
      const nextSkillLevel = levelFromXp(nextSkillXp);
      sqlite
        .prepare("UPDATE skills SET xp = ?, level = ?, updated_at = ? WHERE id = ?")
        .run(nextSkillXp, nextSkillLevel, now, skillRow.id);
    }

    if (effectiveLumina > 0) {
      sqlite
        .prepare(
          `INSERT INTO currency_transactions (id, user_id, amount, balance_after, reason, source_type, idempotency_key, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          newId("cur"),
          input.userId,
          effectiveLumina,
          nextLumina,
          input.reason,
          input.sourceType,
          `cur_${input.idempotencyKey}`,
          now
        );
    }
  });

  tx();

  await checkAndUnlockAchievements(input.userId);
  await emitSystemEvent({
    userId: input.userId,
    eventType: "xp_awarded",
    source: input.sourceType,
    entityType: "skill",
    entityId: input.skillSlug,
    payload: { amount: effectiveXp, verificationType: input.verificationType, reason: input.reason },
    idempotencyKey: `evt_xp_${input.idempotencyKey}`,
  });

  return {
    awardedXp: effectiveXp,
    awardedLumina: effectiveLumina,
    newLevel: resultingLevel,
    duplicate: false,
  };
}

export async function unlockAchievement(params: {
  userId: string;
  code: string;
  title: string;
  description: string;
  category: string;
  rarity?: string;
}) {
  const db = getDb();
  const inserted = await db
    .insert(achievements)
    .values({
      id: newId("ach"),
      userId: params.userId,
      code: params.code,
      title: params.title,
      description: params.description,
      category: params.category,
      rarity: params.rarity ?? "luminescent",
      unlockedAt: nowIso(),
    })
    .onConflictDoNothing()
    .returning();

  return inserted.length > 0;
}

export async function checkAndUnlockAchievements(userId: string) {
  const db = getDb();
  const [profile] = await db
    .select()
    .from(userProfiles)
    .where(eq(userProfiles.userId, userId))
    .limit(1);

  if (!profile) return;

  if (profile.totalXp >= 100) {
    await unlockAchievement({
      userId,
      code: "first_starlight",
      title: "First Starlight",
      description: "Earned your first 100 experience points across real-world progress.",
      category: "progression",
      rarity: "celestial",
    });
  }

  if (profile.characterLevel >= 3) {
    await unlockAchievement({
      userId,
      code: "astral_architect",
      title: "Astral Apprentice",
      description: "Reached Character Level 3 through consistent execution.",
      category: "progression",
      rarity: "radiant",
    });
  }

  const userSkills = await db.select().from(skills).where(eq(skills.userId, userId));
  const verifiedTxs = await db
    .select({ id: xpTransactions.id })
    .from(xpTransactions)
    .where(and(eq(xpTransactions.userId, userId), eq(xpTransactions.verificationType, "verified")));

  if (verifiedTxs.length >= 1) {
    await unlockAchievement({
      userId,
      code: "verified_craft",
      title: "Proof of Craft",
      description: "Completed your first verified learning or engineering milestone.",
      category: "integrity",
      rarity: "auric",
    });
  }

  const activeSkillCount = userSkills.filter((s) => s.xp > 0).length;
  if (activeSkillCount >= 4) {
    await unlockAchievement({
      userId,
      code: "polymath_spark",
      title: "Polymath Spark",
      description: "Built momentum across at least four distinct skill constellations.",
      category: "mastery",
      rarity: "radiant",
    });
  }
}

export async function purchaseCosmetic(userId: string, itemCode: string) {
  const catalogItem = COSMETIC_CATALOG.find((c) => c.itemCode === itemCode);
  if (!catalogItem) {
    throw new Error("Cosmetic item not found");
  }

  const sqlite = getSqlite();
  const now = nowIso();

  const tx = sqlite.transaction(() => {
    const owned = sqlite
      .prepare("SELECT id FROM cosmetic_unlocks WHERE user_id = ? AND item_code = ?")
      .get(userId, itemCode);
    if (owned) {
      throw new Error("Item already unlocked");
    }

    const profile = sqlite
      .prepare("SELECT lumina_balance FROM user_profiles WHERE user_id = ?")
      .get(userId) as { lumina_balance: number } | undefined;
    if (!profile || profile.lumina_balance < catalogItem.costLumina) {
      throw new Error("Insufficient Lumina balance");
    }

    const nextBalance = profile.lumina_balance - catalogItem.costLumina;
    sqlite
      .prepare("UPDATE user_profiles SET lumina_balance = ?, updated_at = ? WHERE user_id = ?")
      .run(nextBalance, now, userId);

    sqlite
      .prepare(
        `INSERT INTO currency_transactions (id, user_id, amount, balance_after, reason, source_type, idempotency_key, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        newId("cur"),
        userId,
        -catalogItem.costLumina,
        nextBalance,
        `Unlocked ${catalogItem.itemName}`,
        "treasury_shop",
        `buy_${userId}_${itemCode}_${now}`,
        now
      );

    sqlite
      .prepare(
        `INSERT INTO cosmetic_unlocks (id, user_id, item_code, item_name, item_type, cost_lumina, equipped, unlocked_at)
         VALUES (?, ?, ?, ?, ?, ?, 0, ?)`
      )
      .run(
        newId("cos"),
        userId,
        catalogItem.itemCode,
        catalogItem.itemName,
        catalogItem.itemType,
        catalogItem.costLumina,
        now
      );

    return { nextBalance, item: catalogItem };
  });

  return tx();
}

export async function equipCosmetic(userId: string, itemCode: string) {
  const db = getDb();
  const [item] = await db
    .select()
    .from(cosmeticUnlocks)
    .where(and(eq(cosmeticUnlocks.userId, userId), eq(cosmeticUnlocks.itemCode, itemCode)))
    .limit(1);

  if (!item) {
    throw new Error("You have not unlocked this cosmetic yet");
  }

  const sqlite = getSqlite();
  const now = nowIso();

  sqlite.transaction(() => {
    sqlite
      .prepare("UPDATE cosmetic_unlocks SET equipped = 0 WHERE user_id = ? AND item_type = ?")
      .run(userId, item.itemType);
    sqlite
      .prepare("UPDATE cosmetic_unlocks SET equipped = 1 WHERE user_id = ? AND item_code = ?")
      .run(userId, itemCode);

    if (item.itemType === "lyra_cosmetic") {
      sqlite
        .prepare("UPDATE user_profiles SET lyra_cosmetic = ?, updated_at = ? WHERE user_id = ?")
        .run(itemCode, now, userId);
    } else if (item.itemType === "sanctuary_theme") {
      sqlite
        .prepare("UPDATE user_profiles SET sanctuary_theme = ?, updated_at = ? WHERE user_id = ?")
        .run(itemCode, now, userId);
    }
  })();

  return item;
}
