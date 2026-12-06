# NEXUS — The Living Universe

NEXUS is an AI-powered personal living universe where real-world execution, deep learning, strategic opportunity discovery, and independent thinking interconnect with an atmospheric celestial RPG sanctuary guided by **LYRA**.

> **Philosophy:** Your real-life progress shapes your virtual world, and your virtual world helps you make measurable progress in real life — without turning life into a manipulative optimization trap.

---

## Core Realms & Capabilities

1. **The Celestial Sanctuary** — LYRA's home, daily focus synthesis (*What matters today*, overdue items, deadlines, falling-behind goals, recent wins), capacity alerts, and Daily/Weekly/Monthly mentor briefings.
2. **The Library of Knowledge** — Searchable concept notes, ideas, study plans, bookmarks, secure file uploads, and spaced-repetition revision scheduling.
3. **The Academy** — Academic semesters, subjects, syllabus mastery, exam tracking, a **Verified Study Forge** timer, and engineering portfolio projects.
4. **The Garden of Growth** — Non-punitive habits, tasks/subtasks, quests, unlocked achievements, and **10 Core Skill Constellations**.
5. **The Observatory** — Long-term strategic goals, the **World Intelligence Engine** (real ingestion from arXiv, Hacker News, GitHub, OpenAlex, and RSS feeds with relevance scoring & source freshness), Opportunity-to-Participation roadmaps, and collaboration tracking.
6. **The Treasury** — Virtual currency (*Lumina*), cosmetic reliquary for LYRA & Sanctuary themes, educational portfolio compounding simulator (virtual only), and opt-in financial goals/expenses.
7. **The Dreamscape** — Multimodal creative studio supporting image uploads, visual understanding, and brainstorming.
8. **The Inner Compass** — Self-Discovery Journal (with per-entry AI-exclusion lock & custom prompts), Independent Thinking Gym (`Explore` / `Challenge` / `Reflect` modes), Belief Laboratory (immutable revision history), Decision Observatory (outcome follow-ups), Editable Identity Observations, and Self-Evolution Timeline.
9. **Control & Memory Center** — Inspect/edit/delete every memory in LYRA's 5-layer memory vault, inspect external integration configuration, export all data to JSON, or delete your account.

---

## Quick Start

### Prerequisites
- Node.js `>= 20.18.0` and npm `>= 10`

### Installation & Setup
```bash
git clone <your-repo-url>
cd nexus
cp .env.example .env.local
npm install
npm run db:migrate
npm run db:seed
npm run dev
```
Open `http://localhost:3000`, register your account in the portal, and enter The Celestial Sanctuary.

### Environment Variables
See `.env.example` for all supported variables. Key values:
- `DATABASE_URL`: Local SQLite file path (default `./data/nexus.db`).
- `SESSION_SECRET`: 64+ character random secret for session token HMAC hashing.
- `GEMINI_API_KEY`: Optional server-side Google Gemini API key. When absent, NEXUS operates deterministically and explicitly reports that live Gemini reasoning is unconfigured.

---

## Testing

```bash
npm run typecheck
npm test
npm run build
```

---

## Documentation
- [Architecture Overview](docs/ARCHITECTURE.md)
- [Database & Cloud Parity](docs/DATABASE.md)
- [API Reference](docs/API.md)
- [Deployment Guide](docs/DEPLOYMENT.md)
