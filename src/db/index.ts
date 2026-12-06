import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import fs from "node:fs";
import path from "node:path";
import * as schema from "./schema";
import { ensureSchema } from "./migrate";

declare global {
  // eslint-disable-next-line no-var
  var __nexusSqlite: Database.Database | undefined;
  // eslint-disable-next-line no-var
  var __nexusDb: BetterSQLite3Database<typeof schema> | undefined;
}

export function resolveDbPath(): string {
  const configured = process.env.DATABASE_URL || "./data/nexus.db";
  if (configured === ":memory:") return ":memory:";
  return path.isAbsolute(configured)
    ? configured
    : path.resolve(process.cwd(), configured);
}

export function createDbConnection(dbPath = resolveDbPath()) {
  if (dbPath !== ":memory:") {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const sqlite = new Database(dbPath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.pragma("foreign_keys = ON");
  sqlite.pragma("busy_timeout = 5000");
  ensureSchema(sqlite);
  const db = drizzle(sqlite, { schema });
  return { sqlite, db };
}

export function getDb(): BetterSQLite3Database<typeof schema> {
  if (process.env.NODE_ENV === "test") {
    if (!global.__nexusDb) {
      const conn = createDbConnection();
      global.__nexusSqlite = conn.sqlite;
      global.__nexusDb = conn.db;
    }
    return global.__nexusDb;
  }

  if (!global.__nexusDb) {
    const conn = createDbConnection();
    global.__nexusSqlite = conn.sqlite;
    global.__nexusDb = conn.db;
  }
  return global.__nexusDb;
}

export function getSqlite(): Database.Database {
  getDb();
  return global.__nexusSqlite!;
}

export function resetTestDb(dbPath = ":memory:") {
  if (global.__nexusSqlite) {
    try {
      global.__nexusSqlite.close();
    } catch {
      // ignore close errors during test reset
    }
  }
  const conn = createDbConnection(dbPath);
  global.__nexusSqlite = conn.sqlite;
  global.__nexusDb = conn.db;
  return conn;
}
