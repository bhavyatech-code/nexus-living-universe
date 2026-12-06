-- NEXUS — The Living Universe
-- PostgreSQL / Supabase + pgvector Schema Parity Reference
-- Apply this schema when deploying to managed PostgreSQL / Supabase.

CREATE EXTENSION IF NOT EXISTS "pgcrypto";
CREATE EXTENSION IF NOT EXISTS "vector";

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  display_name TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS user_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  academic_stage TEXT NOT NULL DEFAULT 'Computer Engineering Student',
  institution TEXT NOT NULL DEFAULT '',
  field_of_study TEXT NOT NULL DEFAULT 'Artificial Intelligence & Software Systems',
  location TEXT NOT NULL DEFAULT 'India',
  interests_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  career_goals_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  active_projects_summary TEXT NOT NULL DEFAULT '',
  available_hours_per_day DOUBLE PRECISION NOT NULL DEFAULT 4,
  character_level INTEGER NOT NULL DEFAULT 1,
  total_xp INTEGER NOT NULL DEFAULT 0,
  lumina_balance INTEGER NOT NULL DEFAULT 120,
  lyra_bond_level INTEGER NOT NULL DEFAULT 1,
  lyra_bond_xp INTEGER NOT NULL DEFAULT 0,
  lyra_mood TEXT NOT NULL DEFAULT 'curious',
  lyra_cosmetic TEXT NOT NULL DEFAULT 'astral_default',
  sanctuary_theme TEXT NOT NULL DEFAULT 'starlight_dawn',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS memory_records (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  layer TEXT NOT NULL DEFAULT 'long_term',
  category TEXT NOT NULL DEFAULT 'general',
  content TEXT NOT NULL,
  normalized_hash TEXT NOT NULL,
  importance INTEGER NOT NULL DEFAULT 3,
  confidence DOUBLE PRECISION NOT NULL DEFAULT 0.85,
  embedding VECTOR(768),
  is_user_edited BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, normalized_hash)
);

CREATE INDEX IF NOT EXISTS memory_embedding_idx
  ON memory_records USING ivfflat (embedding vector_cosine_ops) WITH (lists = 50);

-- Note: Enable Row-Level Security (RLS) when using Supabase Auth directly:
-- ALTER TABLE memory_records ENABLE ROW LEVEL SECURITY;
-- CREATE POLICY "Users manage own memories" ON memory_records
--   USING (auth.uid()::text = user_id);
