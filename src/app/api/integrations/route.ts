import { requireCurrentUser } from "@/server/auth/session";
import { handleApiError, jsonOk } from "@/server/http/response";

export async function GET() {
  try {
    await requireCurrentUser();

    const integrations = [
      {
        id: "gemini",
        name: "Google Gemini AI",
        category: "Intelligence & Multimodal",
        configured: Boolean(process.env.GEMINI_API_KEY?.trim()),
        requiredEnvVars: ["GEMINI_API_KEY"],
        setupNote: "Add GEMINI_API_KEY to .env.local (server-side only) to enable live LYRA reasoning, embeddings, and image/document analysis.",
      },
      {
        id: "public_world_feeds",
        name: "Public World Intelligence Feeds (arXiv, HN, GitHub Public, OpenAlex, RSS)",
        category: "World Intelligence",
        configured: true,
        requiredEnvVars: [],
        setupNote: "Active using public unauthenticated APIs and RSS feeds. Rate limits improve if GITHUB_TOKEN is added.",
      },
      {
        id: "github",
        name: "GitHub Personal Activity & Repos",
        category: "Engineering & Portfolio",
        configured: Boolean(process.env.GITHUB_TOKEN?.trim()),
        requiredEnvVars: ["GITHUB_TOKEN"],
        setupNote: "Configure a read-only personal access token in GITHUB_TOKEN to inspect private or higher-rate GitHub activity.",
      },
      {
        id: "google_calendar",
        name: "Google Calendar",
        category: "Schedule & Deadlines",
        configured: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
        requiredEnvVars: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
        setupNote: "Requires Google Cloud OAuth 2.0 credentials and explicit user authorization. Never modifies external calendars without approval.",
      },
      {
        id: "gmail",
        name: "Gmail",
        category: "Opportunities & Reminders",
        configured: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
        requiredEnvVars: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
        setupNote: "Requires read-only Gmail OAuth scope and explicit user consent.",
      },
      {
        id: "notion",
        name: "Notion Workspace",
        category: "Personal Knowledge",
        configured: Boolean(process.env.NOTION_API_KEY?.trim()),
        requiredEnvVars: ["NOTION_API_KEY"],
        setupNote: "Add a Notion internal integration token in NOTION_API_KEY and share specific pages explicitly.",
      },
      {
        id: "weather",
        name: "Weather Context (OpenWeather)",
        category: "Ambient World",
        configured: Boolean(process.env.OPENWEATHER_API_KEY?.trim()),
        requiredEnvVars: ["OPENWEATHER_API_KEY"],
        setupNote: "Optional ambient weather sync for the Sanctuary sky.",
      },
      {
        id: "market_data",
        name: "Financial Market Data (Alpha Vantage)",
        category: "Treasury Simulation",
        configured: Boolean(process.env.ALPHA_VANTAGE_API_KEY?.trim()),
        requiredEnvVars: ["ALPHA_VANTAGE_API_KEY"],
        setupNote: "Optional historical/quote educational feed for Treasury simulations. Never executes real trades.",
      },
    ];

    return jsonOk({ integrations });
  } catch (err) {
    return handleApiError(err);
  }
}
