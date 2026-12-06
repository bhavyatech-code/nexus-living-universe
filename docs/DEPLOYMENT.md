# Deployment Guide

## Environment Preparation
1. Set a strong `SESSION_SECRET` (64+ random hex characters).
2. Set `GEMINI_API_KEY` on the server (never expose in client bundles).
3. Configure optional integrations (`GITHUB_TOKEN`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NOTION_API_KEY`, `OPENWEATHER_API_KEY`, `ALPHA_VANTAGE_API_KEY`) only for services you want enabled.

## Cloud Architecture
- **Frontend & API**: Deploy on Vercel or Render (Node.js 20+ runtime).
- **Persistent Database**:
  - For single-node persistent disk (e.g., Render Web Service with attached persistent disk at `/data`), SQLite works out of the box via `DATABASE_URL=/data/nexus.db`.
  - For serverless multi-region hosting (Vercel), provision Supabase PostgreSQL using `supabase/schema.sql` and configure `POSTGRES_URL` / `SUPABASE_URL`.
- **Verification Checklist**:
  1. `GET /api/health` returns `200 OK` with `database: "connected"`.
  2. Register a test user, verify login persists across browser refresh.
  3. Trigger `Sync World Pulse` in The Observatory and confirm live external items ingest and persist.
  4. Confirm no `.env` files or API keys appear in client network payloads.
