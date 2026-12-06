# Architecture — NEXUS Living Universe

## High-Level Layers

1. **Presentation Layer (`src/app/`, `src/components/`)**
   - Next.js App Router + React 19 + TypeScript + Tailwind CSS + Framer Motion.
   - Custom *Astral Nocturne & Dawn* design system with deep midnight contrast, celestial backdrop, bespoke animated SVG character (`LyraFox`), persistent companion drawer (`LyraDrawer`), and 7 themed world locations + Inner Compass + Control Center.

2. **API & Validation Layer (`src/app/api/`)**
   - All routes enforce session authentication (`requireCurrentUser`) via HTTP-only HMAC-hashed session cookies (`sessions` table).
   - Every payload is validated server-side using Zod schemas.
   - Rate limiting (`checkRateLimit`) protects auth, AI chat, intelligence sync, and upload endpoints.

3. **Modular Domain Services (`src/server/`)**
   - `auth/`: Scrypt password hashing, timing-safe comparison, session management, password recovery tokens, and atomic user universe provisioning.
   - `ai/`: Central orchestrator routing between `CompanionAgent`, `PlannerAgent`, `LearningAgent`, `CareerAgent`, `WorldAgent`, `FinancialSimAgent`, and `InnerCompassAgent`, with server-validated tool calling (`executeValidatedAiTool`) and prompt-injection boundaries.
   - `memory/`: 5-layer memory engine (short-term conversation window, deduplicated long-term semantic/lexical memories, goals & preferences, `system_events` stream, and rolling conversation summaries).
   - `rpg/`: Evidence-based XP engine distinguishing `verified` milestones from `self_reported` actions, atomic *Lumina* ledger, idempotency keys, achievements, and cosmetic unlocks.
   - `intelligence/`: Live ingestion from real external sources (`arXiv`, `Hacker News Algolia`, `GitHub API`, `OpenAlex`, `RSS`), content-hash deduplication, source health/freshness tracking, personalized relevance scoring, and Daily/Weekly/Monthly mentor briefings.
   - `security/`: Audit logging (`audit_logs`) and idempotent central event pipeline (`system_events`).

4. **Data Layer (`src/db/`)**
   - Drizzle ORM + `better-sqlite3` (WAL mode, `foreign_keys = ON`) for zero-friction local persistence, paired with `supabase/schema.sql` for PostgreSQL + `pgvector` cloud deployment parity.
