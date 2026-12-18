import * as SQLite from 'expo-sqlite';

// One local database. Everything the app needs offline lives here.
export const db = SQLite.openDatabaseSync('wishlist.db');

db.execSync(`
  PRAGMA journal_mode = WAL;
  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY,
    json TEXT NOT NULL,
    fetched_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS wishlist (
    key TEXT PRIMARY KEY,              -- 'dj:<id>' or 'web:<sourceUrl>'
    kind TEXT NOT NULL,                -- 'dummyjson' | 'external'
    product_id INTEGER,
    source_url TEXT UNIQUE,
    snapshot TEXT NOT NULL,            -- readable copy shown offline
    saved_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS query_cache (
    key TEXT PRIMARY KEY,
    json TEXT NOT NULL,
    fetched_at INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS refresh_jobs (
    product_id INTEGER PRIMARY KEY,
    status TEXT NOT NULL,              -- 'queued' | 'running' | 'done' | 'failed'
    error TEXT,
    updated_at INTEGER NOT NULL
  );
`);

export type Row<T> = { data: T; fetchedAt: number };

export function readCache<T>(key: string): Row<T> | null {
  const r = db.getFirstSync<{ json: string; fetched_at: number }>('SELECT json, fetched_at FROM query_cache WHERE key = ?', key);
  return r ? { data: JSON.parse(r.json), fetchedAt: r.fetched_at } : null;
}

export function writeCache(key: string, data: unknown, at = Date.now()) {
  db.runSync('INSERT OR REPLACE INTO query_cache (key, json, fetched_at) VALUES (?, ?, ?)', key, JSON.stringify(data), at);
}

export function readProduct<T>(id: number): Row<T> | null {
  const r = db.getFirstSync<{ json: string; fetched_at: number }>('SELECT json, fetched_at FROM products WHERE id = ?', id);
  return r ? { data: JSON.parse(r.json), fetchedAt: r.fetched_at } : null;
}

export function writeProduct(p: { id: number }, at = Date.now()) {
  db.runSync('INSERT OR REPLACE INTO products (id, json, fetched_at) VALUES (?, ?, ?)', p.id, JSON.stringify(p), at);
}
