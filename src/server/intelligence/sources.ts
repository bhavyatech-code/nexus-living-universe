import { getDb } from "@/db";
import { intelligenceSources } from "@/db/schema";
import { newId, nowIso } from "@/server/shared/utils";

export interface SourceSeed {
  name: string;
  category: string;
  url: string;
  dataType: "arxiv_atom" | "hn_algolia" | "github_api" | "openalex_api" | "rss";
  updateFrequencyMinutes: number;
  reliabilityLevel: "high" | "medium";
}

export const DEFAULT_INTELLIGENCE_SOURCES: SourceSeed[] = [
  {
    name: "arXiv AI & Machine Learning (cs.AI / cs.LG)",
    category: "tech_ai",
    url: "https://export.arxiv.org/api/query?search_query=cat:cs.AI+OR+cat:cs.LG&sortBy=submittedDate&sortOrder=descending&max_results=10",
    dataType: "arxiv_atom",
    updateFrequencyMinutes: 180,
    reliabilityLevel: "high",
  },
  {
    name: "Hacker News Tech & Startup Pulse",
    category: "entrepreneurship",
    url: "https://hn.algolia.com/api/v1/search_by_date?tags=story&numericFilters=points%3E25&hitsPerPage=12",
    dataType: "hn_algolia",
    updateFrequencyMinutes: 90,
    reliabilityLevel: "high",
  },
  {
    name: "GitHub Trending AI & Developer Repositories",
    category: "tech_ai",
    url: "https://api.github.com/search/repositories?q=topic:ai+OR+topic:llm+stars:%3E200&sort=updated&order=desc&per_page=10",
    dataType: "github_api",
    updateFrequencyMinutes: 240,
    reliabilityLevel: "high",
  },
  {
    name: "OpenAlex Recent AI & Computing Research",
    category: "education",
    url: "https://api.openalex.org/works?filter=concepts.id:C154945302,from_publication_date:2025-01-01&sort=publication_date:desc&per-page=10",
    dataType: "openalex_api",
    updateFrequencyMinutes: 360,
    reliabilityLevel: "high",
  },
  {
    name: "Hugging Face Community Blog (RSS)",
    category: "tech_ai",
    url: "https://huggingface.co/blog/feed.xml",
    dataType: "rss",
    updateFrequencyMinutes: 240,
    reliabilityLevel: "high",
  },
  {
    name: "Inc42 Indian Startup & Tech Ecosystem (RSS)",
    category: "india",
    url: "https://inc42.com/feed/",
    dataType: "rss",
    updateFrequencyMinutes: 240,
    reliabilityLevel: "medium",
  },
  {
    name: "DEV Community Hackathons & Engineering (RSS)",
    category: "career",
    url: "https://dev.to/feed/tag/hackathon",
    dataType: "rss",
    updateFrequencyMinutes: 240,
    reliabilityLevel: "medium",
  },
  {
    name: "Reserve Bank of India Press Releases (RSS)",
    category: "finance",
    url: "https://www.rbi.org.in/pressreleases_rss.xml",
    dataType: "rss",
    updateFrequencyMinutes: 360,
    reliabilityLevel: "high",
  },
];

export async function ensureDefaultIntelligenceSources() {
  const db = getDb();
  const now = nowIso();

  for (const src of DEFAULT_INTELLIGENCE_SOURCES) {
    await db
      .insert(intelligenceSources)
      .values({
        id: newId("src"),
        name: src.name,
        category: src.category,
        url: src.url,
        dataType: src.dataType,
        updateFrequencyMinutes: src.updateFrequencyMinutes,
        reliabilityLevel: src.reliabilityLevel,
        availabilityStatus: "pending",
        isActive: true,
        createdAt: now,
      })
      .onConflictDoNothing();
  }
}
