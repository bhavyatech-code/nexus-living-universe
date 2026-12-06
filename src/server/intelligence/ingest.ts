import { XMLParser } from "fast-xml-parser";
import { and, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import {
  academicSubjects,
  careerProjects,
  examinations,
  goals,
  intelligenceItems,
  intelligenceSources,
  opportunities,
  userIntelligenceFeed,
  userPreferences,
  userProfiles,
} from "@/db/schema";
import {
  newId,
  normalizeForHash,
  nowIso,
  safeJsonParse,
  sanitizeExternalUrl,
  sha256,
} from "@/server/shared/utils";
import { ensureDefaultIntelligenceSources } from "./sources";

const xmlParser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
});

export interface NormalizedExternalItem {
  externalId: string;
  title: string;
  summary: string;
  facts: string[];
  category: string;
  url: string;
  authorOrOrg: string;
  publishedAt: string;
  tags: string[];
  importanceLevel: "low" | "medium" | "high";
}

function stripHtml(input: string): string {
  return input
    .replace(/<[^>]*>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

async function fetchWithRetry(url: string, retries = 1): Promise<Response> {
  let lastErr: unknown;
  for (let i = 0; i <= retries; i++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          "User-Agent": "NEXUS-LivingUniverse/1.0 (+https://github.com)",
          Accept: "application/json, application/xml, application/rss+xml, text/xml;q=0.9",
        },
      });
      clearTimeout(timer);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      return res;
    } catch (err) {
      clearTimeout(timer);
      lastErr = err;
    }
  }
  throw lastErr;
}

export function parseArxivAtom(xmlText: string, defaultCategory: string): NormalizedExternalItem[] {
  const parsed = xmlParser.parse(xmlText);
  const rawEntries = parsed?.feed?.entry;
  const entries = Array.isArray(rawEntries) ? rawEntries : rawEntries ? [rawEntries] : [];
  return entries.slice(0, 10).map((entry: Record<string, unknown>) => {
    const title = stripHtml(String(entry.title ?? "Untitled Paper"));
    const summary = stripHtml(String(entry.summary ?? "")).slice(0, 600);
    const idUrl = sanitizeExternalUrl(String(entry.id ?? "")) || "https://arxiv.org";
    const publishedAt = String(entry.published ?? nowIso());
    const rawAuthor = entry.author as Array<{ name?: string }> | { name?: string } | undefined;
    const authorName = Array.isArray(rawAuthor)
      ? rawAuthor.map((a) => a.name).filter(Boolean).slice(0, 3).join(", ")
      : rawAuthor?.name ?? "arXiv Authors";
    return {
      externalId: idUrl,
      title,
      summary: summary || "Research paper ingested from arXiv.",
      facts: [`Published on arXiv (${publishedAt.slice(0, 10)})`, `Authors: ${authorName}`],
      category: defaultCategory,
      url: idUrl,
      authorOrOrg: authorName,
      publishedAt,
      tags: ["research", "arxiv", "ai"],
      importanceLevel: "medium",
    };
  });
}

export function parseHnAlgolia(json: Record<string, unknown>, defaultCategory: string): NormalizedExternalItem[] {
  const hits = Array.isArray(json.hits) ? json.hits : [];
  return hits.slice(0, 12).map((hit: Record<string, unknown>) => {
    const title = String(hit.title ?? "Hacker News Discussion");
    const objectID = String(hit.objectID ?? title);
    const url =
      sanitizeExternalUrl(String(hit.url ?? "")) ||
      `https://news.ycombinator.com/item?id=${encodeURIComponent(objectID)}`;
    const points = Number(hit.points ?? 0);
    const comments = Number(hit.num_comments ?? 0);
    const publishedAt = String(hit.created_at ?? nowIso());
    const lower = title.toLowerCase();
    const category =
      /\b(ai|llm|model|transformer|agent|ml)\b/.test(lower)
        ? "tech_ai"
        : /\b(india|bengaluru|startup|seed|funding|founder)\b/.test(lower)
        ? "entrepreneurship"
        : defaultCategory;
    return {
      externalId: objectID,
      title,
      summary: `Hacker News story with ${points} points and ${comments} comments.`,
      facts: [`HN Score: ${points} points`, `Comments: ${comments}`],
      category,
      url,
      authorOrOrg: String(hit.author ?? "Hacker News"),
      publishedAt,
      tags: ["tech", "hackernews"],
      importanceLevel: points >= 150 ? "high" : "medium",
    };
  });
}

export function parseGithubRepos(json: Record<string, unknown>): NormalizedExternalItem[] {
  const items = Array.isArray(json.items) ? json.items : [];
  return items.slice(0, 10).map((repo: Record<string, unknown>) => {
    const fullName = String(repo.full_name ?? "open-source/repo");
    const stars = Number(repo.stargazers_count ?? 0);
    const language = String(repo.language ?? "Multi");
    const url = sanitizeExternalUrl(String(repo.html_url ?? "")) || "https://github.com";
    const descText = stripHtml(String(repo.description ?? "Active open-source AI repository."));
    return {
      externalId: String(repo.id ?? fullName),
      title: `${fullName} (${stars.toLocaleString()}★)`,
      summary: descText.slice(0, 450),
      facts: [`Language: ${language}`, `Stars: ${stars.toLocaleString()}`, `Updated: ${String(repo.updated_at ?? "").slice(0, 10)}`],
      category: "tech_ai",
      url,
      authorOrOrg: fullName.split("/")[0] || "GitHub",
      publishedAt: String(repo.updated_at ?? nowIso()),
      tags: ["open-source", "github", language.toLowerCase()],
      importanceLevel: stars >= 2000 ? "high" : "medium",
    };
  });
}

export function parseOpenAlexWorks(json: Record<string, unknown>): NormalizedExternalItem[] {
  const results = Array.isArray(json.results) ? json.results : [];
  return results.slice(0, 10).map((work: Record<string, unknown>) => {
    const title = stripHtml(String(work.title ?? "Research Work"));
    const doi = sanitizeExternalUrl(String(work.doi ?? ""));
    const idUrl = sanitizeExternalUrl(String(work.id ?? "")) || "https://openalex.org";
    const pubDate = String(work.publication_date ?? nowIso().slice(0, 10));
    const cited = Number(work.cited_by_count ?? 0);
    return {
      externalId: String(work.id ?? title),
      title,
      summary: `Indexed scholarly work published ${pubDate} (${cited} citations).`,
      facts: [`Published: ${pubDate}`, `Citations: ${cited}`],
      category: "education",
      url: doi || idUrl,
      authorOrOrg: "OpenAlex",
      publishedAt: `${pubDate}T00:00:00.000Z`,
      tags: ["research", "scholarly"],
      importanceLevel: cited >= 20 ? "high" : "medium",
    };
  });
}

export function parseRssOrAtom(xmlText: string, defaultCategory: string): NormalizedExternalItem[] {
  const parsed = xmlParser.parse(xmlText);
  const rssItems = parsed?.rss?.channel?.item;
  const atomEntries = parsed?.feed?.entry;
  const list = Array.isArray(rssItems)
    ? rssItems
    : rssItems
    ? [rssItems]
    : Array.isArray(atomEntries)
    ? atomEntries
    : atomEntries
    ? [atomEntries]
    : [];

  return list.slice(0, 10).map((item: Record<string, unknown>) => {
    const title = stripHtml(String(item.title ?? "Update"));
    const rawLink =
      typeof item.link === "object" && item.link !== null
        ? String((item.link as Record<string, unknown>)["@_href"] ?? "")
        : String(item.link ?? "");
    const url = sanitizeExternalUrl(rawLink) || "https://news.ycombinator.com";
    const rawDesc = String(item.description ?? item.summary ?? item["content:encoded"] ?? "");
    const summary = stripHtml(rawDesc).slice(0, 500) || "External feed article.";
    const rawDate = String(item.pubDate ?? item.published ?? item.updated ?? nowIso());
    const parsedDate = Number.isNaN(Date.parse(rawDate))
      ? nowIso()
      : new Date(rawDate).toISOString();
    const lower = `${title} ${summary}`.toLowerCase();
    const detectedCategory = /\b(hackathon|fellowship|internship|scholarship|competition)\b/.test(lower)
      ? "career"
      : defaultCategory;

    return {
      externalId: String(item.guid ?? url),
      title,
      summary,
      facts: [`Published: ${parsedDate.slice(0, 10)}`],
      category: detectedCategory,
      url,
      authorOrOrg: String(item.author ?? item["dc:creator"] ?? "Verified Feed"),
      publishedAt: parsedDate,
      tags: [detectedCategory],
      importanceLevel: /\b(hackathon|fellowship|internship|launch|release)\b/.test(lower) ? "high" : "medium",
    };
  });
}

export function computePersonalRelevance(params: {
  item: { title: string; summary: string; category: string; tagsJson: string };
  interests: string[];
  projectsSummary: string;
  goalTitles: string[];
  subjectNames: string[];
  location: string;
  hasNearExam: boolean;
  preferredCategories: string[];
}): { score: number; reasons: string[]; recommendedAction: string } {
  const haystack = `${params.item.title} ${params.item.summary} ${params.item.tagsJson}`.toLowerCase();
  const reasons: string[] = [];
  let score = 0.25;

  if (params.preferredCategories.includes(params.item.category)) {
    score += 0.15;
    reasons.push(`Matches tracked category (${params.item.category})`);
  }

  for (const interest of params.interests) {
    const token = interest.toLowerCase().split(/\s+/)[0];
    if (token && token.length > 2 && haystack.includes(token)) {
      score += 0.15;
      reasons.push(`Aligns with interest: ${interest}`);
    }
  }

  for (const goal of params.goalTitles) {
    const words = goal.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
    if (words.some((w) => haystack.includes(w))) {
      score += 0.18;
      reasons.push(`Relevant to active goal: ${goal}`);
      break;
    }
  }

  for (const subj of params.subjectNames) {
    const words = subj.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
    if (words.some((w) => haystack.includes(w))) {
      score += 0.12;
      reasons.push(`Supports subject: ${subj}`);
      break;
    }
  }

  if (
    params.projectsSummary &&
    params.projectsSummary
      .toLowerCase()
      .split(/\s+/)
      .some((w) => w.length > 4 && haystack.includes(w))
  ) {
    score += 0.15;
    reasons.push("Connected to your active project focus");
  }

  if (params.location.toLowerCase().includes("india") && haystack.includes("india")) {
    score += 0.15;
    reasons.push("India-specific relevance");
  }

  let recommendedAction = "Skim summary and save to Library if useful for future reference.";
  if (/\b(hackathon|internship|fellowship|scholarship|challenge|competition)\b/.test(haystack)) {
    recommendedAction = params.hasNearExam
      ? "Bookmark for post-exam review — you have an upcoming exam within 7 days."
      : "Evaluate eligibility and promote to Opportunity Pipeline if aligned.";
  } else if (score >= 0.65) {
    recommendedAction = "High-signal update — review key takeaways or link to a study note.";
  }

  return {
    score: Math.min(1, Number(score.toFixed(2))),
    reasons: reasons.length > 0 ? reasons.slice(0, 4) : ["General technology & development radar"],
    recommendedAction,
  };
}

export async function syncWorldIntelligence(userId?: string): Promise<{
  sourcesChecked: number;
  sourcesSucceeded: number;
  itemsInserted: number;
  sourceErrors: Array<{ name: string; error: string }>;
}> {
  await ensureDefaultIntelligenceSources();
  const db = getDb();
  const activeSources = await db
    .select()
    .from(intelligenceSources)
    .where(eq(intelligenceSources.isActive, true));

  let sourcesSucceeded = 0;
  let itemsInserted = 0;
  const sourceErrors: Array<{ name: string; error: string }> = [];
  const now = nowIso();

  for (const src of activeSources) {
    try {
      const res = await fetchWithRetry(src.url, 1);
      let normalized: NormalizedExternalItem[] = [];

      if (src.dataType === "arxiv_atom") {
        normalized = parseArxivAtom(await res.text(), src.category);
      } else if (src.dataType === "hn_algolia") {
        normalized = parseHnAlgolia((await res.json()) as Record<string, unknown>, src.category);
      } else if (src.dataType === "github_api") {
        normalized = parseGithubRepos((await res.json()) as Record<string, unknown>);
      } else if (src.dataType === "openalex_api") {
        normalized = parseOpenAlexWorks((await res.json()) as Record<string, unknown>);
      } else if (src.dataType === "rss") {
        normalized = parseRssOrAtom(await res.text(), src.category);
      }

      for (const item of normalized) {
        const contentHash = sha256(`${normalizeForHash(item.title)}|${item.url}`);
        const inserted = await db
          .insert(intelligenceItems)
          .values({
            id: newId("int"),
            sourceId: src.id,
            externalId: item.externalId,
            contentHash,
            title: item.title,
            summary: item.summary,
            factsJson: JSON.stringify(item.facts),
            aiInterpretation: `Sourced from ${src.name}. Verify official link before acting.`,
            category: item.category,
            url: item.url,
            authorOrOrg: item.authorOrOrg,
            publishedAt: item.publishedAt,
            lastVerifiedAt: now,
            tagsJson: JSON.stringify(item.tags),
            importanceLevel: item.importanceLevel,
            isExpired: false,
            createdAt: now,
          })
          .onConflictDoNothing()
          .returning({ id: intelligenceItems.id });

        if (inserted.length > 0) {
          itemsInserted++;
        }
      }

      await db
        .update(intelligenceSources)
        .set({
          lastAttemptAt: now,
          lastSuccessfulSyncAt: now,
          lastError: null,
          availabilityStatus: "active",
        })
        .where(eq(intelligenceSources.id, src.id));

      sourcesSucceeded++;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Sync failed";
      sourceErrors.push({ name: src.name, error: msg });
      await db
        .update(intelligenceSources)
        .set({
          lastAttemptAt: now,
          lastError: msg,
          availabilityStatus: "degraded",
        })
        .where(eq(intelligenceSources.id, src.id));
    }
  }

  if (userId) {
    await refreshUserIntelligenceScores(userId);
  }

  return {
    sourcesChecked: activeSources.length,
    sourcesSucceeded,
    itemsInserted,
    sourceErrors,
  };
}

export async function refreshUserIntelligenceScores(userId: string) {
  const db = getDb();
  const [profile] = await db.select().from(userProfiles).where(eq(userProfiles.userId, userId)).limit(1);
  const [prefs] = await db.select().from(userPreferences).where(eq(userPreferences.userId, userId)).limit(1);
  const [userGoals, userSubjects, userProjects, upcomingExams, recentItems] = await Promise.all([
    db.select({ title: goals.title }).from(goals).where(and(eq(goals.userId, userId), eq(goals.status, "active"))),
    db.select({ name: academicSubjects.name }).from(academicSubjects).where(eq(academicSubjects.userId, userId)),
    db.select({ title: careerProjects.title }).from(careerProjects).where(eq(careerProjects.userId, userId)),
    db.select({ examDate: examinations.examDate }).from(examinations).where(and(eq(examinations.userId, userId), eq(examinations.status, "upcoming"))),
    db.select().from(intelligenceItems).orderBy(desc(intelligenceItems.publishedAt)).limit(60),
  ]);

  const interests = safeJsonParse<string[]>(profile?.interestsJson, []);
  const preferredCategories = safeJsonParse<string[]>(
    prefs?.intelligenceCategoriesJson,
    ["tech_ai", "career", "entrepreneurship", "india", "education", "finance"]
  );
  const hasNearExam = upcomingExams.some((e) => {
    const days = (new Date(e.examDate).getTime() - Date.now()) / 86400000;
    return days >= 0 && days <= 7;
  });

  const now = nowIso();
  for (const item of recentItems) {
    const rel = computePersonalRelevance({
      item,
      interests,
      projectsSummary: `${profile?.activeProjectsSummary ?? ""} ${userProjects.map((p) => p.title).join(" ")}`,
      goalTitles: userGoals.map((g) => g.title),
      subjectNames: userSubjects.map((s) => s.name),
      location: profile?.location ?? "India",
      hasNearExam,
      preferredCategories,
    });

    await db
      .insert(userIntelligenceFeed)
      .values({
        id: newId("uif"),
        userId,
        itemId: item.id,
        relevanceScore: rel.score,
        relevanceReasonsJson: JSON.stringify(rel.reasons),
        recommendedAction: rel.recommendedAction,
        isBookmarked: false,
        userAnnotation: "",
        isDismissed: false,
        createdAt: now,
      })
      .onConflictDoNothing();
  }
}

export async function promoteItemToOpportunity(userId: string, itemId: string) {
  const db = getDb();
  const [item] = await db
    .select()
    .from(intelligenceItems)
    .where(eq(intelligenceItems.id, itemId))
    .limit(1);
  if (!item) throw new Error("Intelligence item not found");

  const [src] = await db
    .select()
    .from(intelligenceSources)
    .where(eq(intelligenceSources.id, item.sourceId))
    .limit(1);

  const now = nowIso();
  const id = newId("opp");
  const lower = `${item.title} ${item.summary}`.toLowerCase();
  const oppCategory = lower.includes("hackathon")
    ? "hackathon"
    : lower.includes("internship")
    ? "internship"
    : lower.includes("fellowship")
    ? "fellowship"
    : lower.includes("scholarship")
    ? "scholarship"
    : "competition";

  await db.insert(opportunities).values({
    id,
    userId,
    intelligenceItemId: item.id,
    name: item.title,
    description: item.summary,
    category: oppCategory,
    officialSource: src?.name ?? item.authorOrOrg,
    applicationUrl: item.url,
    eligibility: "Check official source link (not auto-assumed)",
    location: lower.includes("india") ? "India / Hybrid" : "Verify on official page",
    requirementsJson: JSON.stringify([]),
    skillsRequiredJson: item.tagsJson,
    estimatedPrepHours: 12,
    benefits: "Skill building, portfolio artifact, and real-world experience",
    status: "under_evaluation",
    participationPlanJson: JSON.stringify({
      checklist: [
        "1. Verify official announcement & eligibility criteria",
        "2. Confirm deadline against upcoming exams/commitments",
        "3. Define a focused scope & project idea",
        "4. Identify skill gaps & prep resources",
        "5. Check potential collaborators",
        "6. Build & test core prototype",
        "7. Prepare documentation & submission checklist",
        "8. Conduct post-event reflection",
      ],
    }),
    lastVerifiedAt: item.lastVerifiedAt,
    createdAt: now,
    updatedAt: now,
  });

  return id;
}
