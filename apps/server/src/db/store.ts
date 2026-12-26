import { DatabaseSync } from "node:sqlite";
import { mkdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { randomBytes } from "node:crypto";

export function openStore(path: string): DatabaseSync {
  if (path !== ":memory:") mkdirSync(dirname(resolve(path)), { recursive: true });
  const db = new DatabaseSync(path);
  db.exec(`
    PRAGMA foreign_keys=ON;
    PRAGMA busy_timeout=5000;
    PRAGMA journal_mode=WAL;
    CREATE TABLE IF NOT EXISTS metadata (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY, email TEXT NOT NULL UNIQUE, name TEXT NOT NULL,
      password_hash TEXT NOT NULL, role TEXT NOT NULL DEFAULT 'fan' CHECK(role IN ('fan','admin')),
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS matches (id TEXT PRIMARY KEY, state TEXT NOT NULL, seq INTEGER NOT NULL DEFAULT 0);
    CREATE TABLE IF NOT EXISTS balls (
      match_id TEXT NOT NULL REFERENCES matches(id), seq INTEGER NOT NULL,
      innings INTEGER NOT NULL, over_no INTEGER NOT NULL, event TEXT NOT NULL,
      commentary TEXT NOT NULL, ai_commentary INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL,
      PRIMARY KEY(match_id, seq)
    );
    CREATE INDEX IF NOT EXISTS balls_over ON balls(match_id, innings, over_no);
    CREATE TABLE IF NOT EXISTS predictions (
      id TEXT PRIMARY KEY, match_id TEXT NOT NULL REFERENCES matches(id), user_id TEXT NOT NULL REFERENCES users(id),
      innings INTEGER NOT NULL, over_no INTEGER NOT NULL, bucket TEXT NOT NULL CHECK(bucket IN ('0-5','6-10','11+')),
      points INTEGER, status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','scored','void')),
      created_at TEXT NOT NULL, UNIQUE(match_id,user_id,innings,over_no)
    );
    CREATE INDEX IF NOT EXISTS predictions_over ON predictions(match_id, innings, over_no, status);
    CREATE TABLE IF NOT EXISTS chat (
      id TEXT PRIMARY KEY, match_id TEXT NOT NULL REFERENCES matches(id), user_id TEXT NOT NULL REFERENCES users(id),
      text TEXT NOT NULL, created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS chat_match ON chat(match_id, created_at);
    CREATE TABLE IF NOT EXISTS chat_attempts (user_id TEXT NOT NULL, at INTEGER NOT NULL);
    CREATE INDEX IF NOT EXISTS chat_attempts_user ON chat_attempts(user_id, at);
    CREATE INDEX IF NOT EXISTS chat_attempts_time ON chat_attempts(at);
    CREATE TABLE IF NOT EXISTS push_subscriptions (
      endpoint TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), match_id TEXT NOT NULL REFERENCES matches(id),
      subscription TEXT NOT NULL, created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS push_match ON push_subscriptions(match_id);
    CREATE TABLE IF NOT EXISTS summaries (
      match_id TEXT NOT NULL REFERENCES matches(id), innings INTEGER NOT NULL, summary TEXT NOT NULL, 
      PRIMARY KEY(match_id, innings)
    );
  `);
  return db;
}

export function transaction<T>(db: DatabaseSync, fn: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try { const value = fn(); db.exec("COMMIT"); return value; }
  catch (err) { db.exec("ROLLBACK"); throw err; }
}

export function getSecret(db: DatabaseSync, configured?: string): string {
  if (configured) return configured;
  db.prepare("INSERT OR IGNORE INTO metadata(key,value) VALUES('jwt_secret',?)").run(randomBytes(48).toString("hex"));
  return String(db.prepare("SELECT value FROM metadata WHERE key='jwt_secret'").get()!.value);
}
