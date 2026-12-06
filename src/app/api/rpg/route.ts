import { and, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db";
import {
  achievements,
  cosmeticUnlocks,
  currencyTransactions,
  financialGoalsAndExpenses,
  financialSimulations,
  quests,
  skills,
  userPreferences,
  userProfiles,
  xpTransactions,
} from "@/db/schema";
import { requireCurrentUser } from "@/server/auth/session";
import { handleApiError, jsonOk } from "@/server/http/response";
import {
  awardXp,
  COSMETIC_CATALOG,
  equipCosmetic,
  purchaseCosmetic,
} from "@/server/rpg/engine";
import { newId, nowIso, todayDateStr } from "@/server/shared/utils";

const rpgActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create_quest"),
    title: z.string().min(3).max(140),
    description: z.string().min(3).max(500),
    questType: z.enum(["daily", "weekly", "challenge"]).default("daily"),
    skillSlug: z.string().min(2).max(40),
    xpReward: z.number().int().min(20).max(120).default(45),
  }),
  z.object({
    action: z.literal("complete_quest"),
    questId: z.string().min(3),
  }),
  z.object({
    action: z.literal("buy_cosmetic"),
    itemCode: z.string().min(2),
  }),
  z.object({
    action: z.literal("equip_cosmetic"),
    itemCode: z.string().min(2),
  }),
  z.object({
    action: z.literal("create_simulation"),
    title: z.string().min(2).max(140),
    scenarioType: z.string().default("index_compounding"),
    virtualCapital: z.number().min(100).max(100_000_000).default(100000),
    holdings: z
      .array(
        z.object({
          asset: z.string(),
          allocationPct: z.number().min(0).max(100),
          expectedAnnualReturnPct: z.number().min(-50).max(60),
        })
      )
      .max(10),
    notes: z.string().max(1500).default(""),
  }),
  z.object({
    action: z.literal("add_financial_entry"),
    entryType: z.enum(["goal", "expense"]),
    title: z.string().min(2).max(120),
    amount: z.number().min(0),
    targetAmount: z.number().min(0).optional(),
    category: z.string().default("education"),
  }),
]);

export async function GET() {
  try {
    const user = await requireCurrentUser();
    const db = getDb();
    const [
      profile,
      prefs,
      userSkills,
      userQuests,
      userAchievements,
      xpLedger,
      currencyLedger,
      unlockedCosmetics,
      simulations,
      finEntries,
    ] = await Promise.all([
      db.select().from(userProfiles).where(eq(userProfiles.userId, user.id)).limit(1),
      db.select().from(userPreferences).where(eq(userPreferences.userId, user.id)).limit(1),
      db.select().from(skills).where(eq(skills.userId, user.id)),
      db.select().from(quests).where(eq(quests.userId, user.id)).orderBy(desc(quests.createdAt)),
      db.select().from(achievements).where(eq(achievements.userId, user.id)).orderBy(desc(achievements.unlockedAt)),
      db.select().from(xpTransactions).where(eq(xpTransactions.userId, user.id)).orderBy(desc(xpTransactions.createdAt)).limit(25),
      db.select().from(currencyTransactions).where(eq(currencyTransactions.userId, user.id)).orderBy(desc(currencyTransactions.createdAt)).limit(25),
      db.select().from(cosmeticUnlocks).where(eq(cosmeticUnlocks.userId, user.id)),
      db.select().from(financialSimulations).where(eq(financialSimulations.userId, user.id)).orderBy(desc(financialSimulations.updatedAt)),
      db.select().from(financialGoalsAndExpenses).where(eq(financialGoalsAndExpenses.userId, user.id)).orderBy(desc(financialGoalsAndExpenses.createdAt)),
    ]);

    return jsonOk({
      profile: profile[0] ?? null,
      expenseTrackingEnabled: prefs[0]?.expenseTrackingEnabled ?? false,
      skills: userSkills,
      quests: userQuests,
      achievements: userAchievements,
      xpLedger,
      currencyLedger,
      cosmeticCatalog: COSMETIC_CATALOG,
      unlockedCosmetics,
      simulations,
      financialEntries: finEntries,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireCurrentUser();
    const body = rpgActionSchema.parse(await req.json());
    const db = getDb();
    const now = nowIso();

    if (body.action === "create_quest") {
      const id = newId("qst");
      await db.insert(quests).values({
        id,
        userId: user.id,
        title: body.title.trim(),
        description: body.description.trim(),
        questType: body.questType,
        category: "custom",
        targetCount: 1,
        currentCount: 0,
        xpReward: body.xpReward,
        luminaReward: Math.round(body.xpReward * 0.4),
        skillSlug: body.skillSlug,
        verificationType: "self_reported",
        status: "active",
        createdAt: now,
      });
      return jsonOk({ id }, 201);
    }

    if (body.action === "complete_quest") {
      const [quest] = await db
        .select()
        .from(quests)
        .where(and(eq(quests.id, body.questId), eq(quests.userId, user.id)))
        .limit(1);
      if (!quest) return jsonOk({ error: "Quest not found" }, 404);
      if (quest.status === "completed") {
        return jsonOk({ ok: true, alreadyCompleted: true });
      }

      await db
        .update(quests)
        .set({
          status: "completed",
          currentCount: quest.targetCount,
          completedAt: now,
        })
        .where(eq(quests.id, quest.id));

      const xpRes = await awardXp({
        userId: user.id,
        skillSlug: quest.skillSlug,
        baseAmount: quest.xpReward,
        sourceType: "quest_completion",
        sourceId: quest.id,
        verificationType: quest.verificationType === "verified" ? "verified" : "self_reported",
        reason: `Completed quest: ${quest.title}`,
        idempotencyKey: `quest_done_${quest.id}`,
        luminaBonus: quest.luminaReward,
      });

      return jsonOk({ ok: true, ...xpRes });
    }

    if (body.action === "buy_cosmetic") {
      const res = await purchaseCosmetic(user.id, body.itemCode);
      return jsonOk({ ok: true, ...res });
    }

    if (body.action === "equip_cosmetic") {
      const item = await equipCosmetic(user.id, body.itemCode);
      return jsonOk({ ok: true, equipped: item });
    }

    if (body.action === "create_simulation") {
      const id = newId("sim");
      await db.insert(financialSimulations).values({
        id,
        userId: user.id,
        title: body.title.trim(),
        scenarioType: body.scenarioType,
        virtualCapital: body.virtualCapital,
        holdingsJson: JSON.stringify(body.holdings),
        decisionsHistoryJson: JSON.stringify([
          { date: todayDateStr(), note: "Initialized educational portfolio simulation (virtual only)" },
        ]),
        notes: body.notes,
        createdAt: now,
        updatedAt: now,
      });
      await awardXp({
        userId: user.id,
        skillSlug: "financial_literacy",
        baseAmount: 35,
        sourceType: "financial_simulation",
        sourceId: id,
        verificationType: "verified",
        reason: `Built simulated portfolio: ${body.title}`,
        idempotencyKey: `finsim_${id}`,
      });
      return jsonOk({ id }, 201);
    }

    // add_financial_entry
    const [prefs] = await db
      .select()
      .from(userPreferences)
      .where(eq(userPreferences.userId, user.id))
      .limit(1);
    if (body.entryType === "expense" && !prefs?.expenseTrackingEnabled) {
      return jsonOk(
        { error: "Expense tracking is disabled. Enable it explicitly in Settings or Treasury controls." },
        403
      );
    }

    const id = newId("fin");
    await db.insert(financialGoalsAndExpenses).values({
      id,
      userId: user.id,
      entryType: body.entryType,
      title: body.title.trim(),
      amount: body.amount,
      targetAmount: body.targetAmount ?? null,
      category: body.category,
      entryDate: todayDateStr(),
      createdAt: now,
    });
    return jsonOk({ id }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
