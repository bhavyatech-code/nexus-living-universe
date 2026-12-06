# Database Architecture

NEXUS uses a normalized relational schema defined in `src/db/schema.ts` and migrated idempotently via `src/db/migrate.ts` (`npm run db:migrate`).

## Core Entity Groups
- **Identity & Auth**: `users`, `sessions`, `password_reset_tokens`, `user_profiles`, `user_preferences`
- **Life Management**: `goals`, `tasks`, `subtasks`, `habits`, `habit_logs` (unique `(habit_id, logged_date)`), `calendar_events`
- **Academics & Career**: `academic_semesters`, `academic_subjects`, `examinations`, `study_sessions`, `career_projects`
- **Knowledge & Storage**: `knowledge_notes`, `uploaded_documents`
- **RPG & Treasury**: `skills` (unique `(user_id, slug)`), `xp_transactions` (unique `idempotency_key`), `achievements` (unique `(user_id, code)`), `quests`, `currency_transactions` (unique `idempotency_key`), `cosmetic_unlocks`, `financial_simulations`, `financial_goals_expenses`
- **LYRA AI & 5-Layer Memory**: `ai_conversations`, `ai_messages`, `memory_records` (unique `(user_id, normalized_hash)`), `agent_execution_logs`
- **Event Pipeline & Security**: `system_events` (unique `idempotency_key`), `notifications`, `audit_logs`
- **World Intelligence**: `intelligence_sources`, `intelligence_items` (unique `content_hash`), `user_intelligence_feed` (unique `(user_id, item_id)`), `opportunities`, `mentor_briefings`, `networking_contacts`
- **Inner Compass**: `journal_entries`, `custom_reflection_prompts`, `belief_records`, `belief_revisions`, `decision_records`, `personality_observations`, `thinking_exercises`

## PostgreSQL / Supabase Migration Parity
See `supabase/schema.sql` for PostgreSQL + `pgvector` (`VECTOR(768)` + `ivfflat` index + RLS policy example) when deploying to Supabase.
