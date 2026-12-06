import { eq } from "drizzle-orm";
import { getDb } from "./index";
import { users } from "./schema";
import { ensureDefaultIntelligenceSources } from "@/server/intelligence/sources";
import { hashPassword } from "@/server/auth/crypto";
import { provisionNewUserUniverse } from "@/server/auth/provision";
import { newId, nowIso } from "@/server/shared/utils";

async function main() {
  await ensureDefaultIntelligenceSources();

  if (process.env.SEED_DEMO === "1") {
    const db = getDb();
    const demoEmail = "aria@nexus.universe";
    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, demoEmail))
      .limit(1);

    if (existing.length === 0) {
      const userId = newId("usr");
      const now = nowIso();
      await db.insert(users).values({
        id: userId,
        email: demoEmail,
        passwordHash: hashPassword("Starlight!2026"),
        displayName: "Aria",
        createdAt: now,
        updatedAt: now,
      });
      await provisionNewUserUniverse({ userId, displayName: "Aria" });
      console.log(`Seeded demo account (${demoEmail})`);
    }
  }

  console.log("NEXUS database seed completed (intelligence sources initialized).");
}

main().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
