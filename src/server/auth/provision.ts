import { getDb } from "@/db";
import {
  cosmeticUnlocks,
  customReflectionPrompts,
  quests,
  skills,
  userPreferences,
  userProfiles,
} from "@/db/schema";
import { CORE_SKILLS } from "@/server/rpg/engine";
import { newId, nowIso } from "@/server/shared/utils";
import { ensureDefaultIntelligenceSources } from "@/server/intelligence/sources";

const DEFAULT_REFLECTION_PROMPTS = [
  {
    category: "Values & Direction",
    question: "Which ambition on your plate right now comes from genuine curiosity, and which feels borrowed from external expectations?",
  },
  {
    category: "Procrastination & Friction",
    question: "What task have you been circling around without starting? Is the real blocker difficulty, ambiguity, or fear of imperfect output?",
  },
  {
    category: "Independent Thinking",
    question: "What common belief in tech or career planning do you currently accept without having tested it yourself?",
  },
  {
    category: "Energy & Rest",
    question: "What kind of work left you energized this week versus quietly drained?",
  },
];

export async function provisionNewUserUniverse(params: {
  userId: string;
  displayName: string;
}) {
  const db = getDb();
  const now = nowIso();

  await db
    .insert(userProfiles)
    .values({
      userId: params.userId,
      academicStage: "Computer Engineering Student",
      institution: "",
      fieldOfStudy: "Artificial Intelligence & Software Engineering",
      location: "India",
      interestsJson: JSON.stringify([
        "Artificial Intelligence",
        "Software Architecture",
        "Entrepreneurship",
        "Investing & Markets",
      ]),
      careerGoalsJson: JSON.stringify([
        "Build meaningful AI products",
        "Secure high-impact engineering/research opportunities",
      ]),
      activeProjectsSummary: "",
      availableHoursPerDay: 4,
      currentCapacityNote: "Balancing classes, projects, and personal exploration.",
      characterLevel: 1,
      totalXp: 0,
      luminaBalance: 120,
      lyraBondLevel: 1,
      lyraBondXp: 0,
      lyraMood: "curious",
      lyraCosmetic: "astral_default",
      sanctuaryTheme: "starlight_dawn",
      updatedAt: now,
    })
    .onConflictDoNothing();

  await db
    .insert(userPreferences)
    .values({
      userId: params.userId,
      proactiveBriefingsEnabled: true,
      briefingFrequency: "daily",
      intelligenceCategoriesJson: JSON.stringify([
        "tech_ai",
        "career",
        "entrepreneurship",
        "india",
        "education",
        "finance",
      ]),
      independentMindMode: "explore",
      challengeIntensity: "balanced",
      reflectionFrequency: "gentle",
      expenseTrackingEnabled: false,
      notificationsEnabled: true,
      lyraAskBeforeAnswering: true,
      updatedAt: now,
    })
    .onConflictDoNothing();

  for (const skill of CORE_SKILLS) {
    await db
      .insert(skills)
      .values({
        id: newId("skl"),
        userId: params.userId,
        slug: skill.slug,
        name: skill.name,
        category: skill.category,
        level: 1,
        xp: 0,
        evidenceSummary: "Awaiting first milestone",
        updatedAt: now,
      })
      .onConflictDoNothing();
  }

  await db
    .insert(cosmeticUnlocks)
    .values([
      {
        id: newId("cos"),
        userId: params.userId,
        itemCode: "astral_default",
        itemName: "Astral Veil (Default)",
        itemType: "lyra_cosmetic",
        costLumina: 0,
        equipped: true,
        unlockedAt: now,
      },
      {
        id: newId("cos"),
        userId: params.userId,
        itemCode: "starlight_dawn",
        itemName: "Celestial Sanctuary (Default)",
        itemType: "sanctuary_theme",
        costLumina: 0,
        equipped: true,
        unlockedAt: now,
      },
    ])
    .onConflictDoNothing();

  const starterQuests = [
    {
      title: "Anchor Your Sanctuary Context",
      description: "Tell LYRA what you are currently studying, building, or wrestling with.",
      questType: "story",
      category: "clarity",
      xpReward: 50,
      luminaReward: 30,
      skillSlug: "communication",
      verificationType: "verified",
    },
    {
      title: "One Deliberate Deep-Work Session",
      description: "Complete and log a focused study or coding session in The Academy.",
      questType: "daily",
      category: "execution",
      xpReward: 65,
      luminaReward: 25,
      skillSlug: "consistency",
      verificationType: "verified",
    },
    {
      title: "Examine One Assumption",
      description: "Record one belief in the Inner Compass Belief Laboratory with supporting and challenging evidence.",
      questType: "weekly",
      category: "thinking",
      xpReward: 60,
      luminaReward: 25,
      skillSlug: "intelligence",
      verificationType: "verified",
    },
  ];

  for (const q of starterQuests) {
    await db.insert(quests).values({
      id: newId("qst"),
      userId: params.userId,
      title: q.title,
      description: q.description,
      questType: q.questType,
      category: q.category,
      targetCount: 1,
      currentCount: 0,
      xpReward: q.xpReward,
      luminaReward: q.luminaReward,
      skillSlug: q.skillSlug,
      verificationType: q.verificationType,
      status: "active",
      createdAt: now,
    });
  }

  for (let i = 0; i < DEFAULT_REFLECTION_PROMPTS.length; i++) {
    const prompt = DEFAULT_REFLECTION_PROMPTS[i];
    await db.insert(customReflectionPrompts).values({
      id: newId("prm"),
      userId: params.userId,
      category: prompt.category,
      question: prompt.question,
      sortOrder: i,
      isArchived: false,
      createdAt: now,
    });
  }

  await ensureDefaultIntelligenceSources();
}
