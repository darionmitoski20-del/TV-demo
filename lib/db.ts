// SQLite database (uses the SQLite that is built into Node.js 22.13+, no extra install).
import fs from "node:fs";
import path from "node:path";
import type { DatabaseSync } from "node:sqlite";

export const DATA_DIR = path.resolve(process.env.FITSCREEN_DATA_DIR || path.join(process.cwd(), "data"));
export const VIDEO_DIR = path.join(DATA_DIR, "videos");
export const UPLOAD_TMP_DIR = path.join(DATA_DIR, "uploads-tmp");

type SqliteModule = typeof import("node:sqlite");

const globalForDb = globalThis as unknown as { __fitscreenDb?: DatabaseSync };

export function db(): DatabaseSync {
  if (globalForDb.__fitscreenDb) return globalForDb.__fitscreenDb;

  fs.mkdirSync(VIDEO_DIR, { recursive: true });
  fs.mkdirSync(UPLOAD_TMP_DIR, { recursive: true });

  // Loaded at runtime so the Next.js bundler leaves it alone.
  const sqlite = process.getBuiltinModule("node:sqlite") as SqliteModule;
  const database = new sqlite.DatabaseSync(path.join(DATA_DIR, "fitscreen.db"));
  database.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS videos (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      size INTEGER NOT NULL,
      muted INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS devices (
      id TEXT PRIMARY KEY,
      pair_code TEXT NOT NULL,
      paired INTEGER NOT NULL DEFAULT 0,
      created_at INTEGER NOT NULL,
      last_seen INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);
  globalForDb.__fitscreenDb = database;
  return database;
}

export function getSetting(key: string): string | null {
  const row = db().prepare("SELECT value FROM settings WHERE key = ?").get(key) as { value: string } | undefined;
  return row ? row.value : null;
}

export function setSetting(key: string, value: string | null): void {
  if (value === null) {
    db().prepare("DELETE FROM settings WHERE key = ?").run(key);
  } else {
    db()
      .prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value")
      .run(key, value);
  }
}
