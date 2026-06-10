import path from "node:path";
import fs from "node:fs";
import Database from "better-sqlite3";
import { drizzle, type BetterSQLite3Database } from "drizzle-orm/better-sqlite3";
import * as schema from "./schema";

// The tables are created on first connect so the app runs without a separate
// migration step. Drizzle-kit (npm run db:push) can still be used to evolve the
// schema later.
const CREATE_TABLES = `
CREATE TABLE IF NOT EXISTS tasks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  description TEXT,
  status TEXT NOT NULL DEFAULT 'todo',
  priority TEXT NOT NULL DEFAULT 'medium',
  due_date TEXT,
  due_time TEXT,
  category TEXT,
  tags TEXT NOT NULL DEFAULT '[]',
  source TEXT NOT NULL DEFAULT 'manual',
  created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
  updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP),
  completed_at TEXT
);

CREATE TABLE IF NOT EXISTS ai_generations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  prompt TEXT NOT NULL,
  raw_response TEXT,
  model TEXT,
  created_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (CURRENT_TIMESTAMP)
);
`;

// SQLite cannot "ADD COLUMN IF NOT EXISTS", so check pragma first. Keeps
// existing databases working after a schema bump.
function ensureColumns(sqlite: Database.Database): void {
  const cols = sqlite
    .prepare("PRAGMA table_info(tasks)")
    .all() as { name: string }[];
  if (!cols.some((c) => c.name === "due_time")) {
    sqlite.exec("ALTER TABLE tasks ADD COLUMN due_time TEXT");
  }
}

function createDb(): BetterSQLite3Database<typeof schema> {
  const dbPath = process.env.DATABASE_PATH
    ? path.resolve(process.env.DATABASE_PATH)
    : path.join(process.cwd(), "data", "todo.db");

  fs.mkdirSync(path.dirname(dbPath), { recursive: true });

  const sqlite = new Database(dbPath);
  sqlite.pragma("journal_mode = WAL");
  sqlite.exec(CREATE_TABLES);
  ensureColumns(sqlite);

  return drizzle(sqlite, { schema });
}

// Reuse a single connection across hot reloads in dev.
const globalForDb = globalThis as unknown as {
  __autokevoDb?: BetterSQLite3Database<typeof schema>;
};

export const db: BetterSQLite3Database<typeof schema> =
  globalForDb.__autokevoDb ?? (globalForDb.__autokevoDb = createDb());
