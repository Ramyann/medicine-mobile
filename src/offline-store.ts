import * as SQLite from 'expo-sqlite';

export type QueueItem = { id: string; type: 'sales_order' | 'complete_visit'; payload: string; createdAt: string };

let database: Promise<SQLite.SQLiteDatabase> | undefined;

async function getDatabase() {
  database ??= SQLite.openDatabaseAsync('pharmaflow-mandoub.db');
  const db = await database;
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE IF NOT EXISTS sync_queue (
      id TEXT PRIMARY KEY NOT NULL,
      type TEXT NOT NULL,
      payload TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS cache_entries (
      cache_key TEXT PRIMARY KEY NOT NULL,
      payload TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);
  return db;
}

export async function addToQueue(item: QueueItem) {
  const db = await getDatabase();
  await db.runAsync('INSERT INTO sync_queue (id, type, payload, created_at) VALUES (?, ?, ?, ?)', item.id, item.type, item.payload, item.createdAt);
}

export async function listQueue() {
  const db = await getDatabase();
  return db.getAllAsync<QueueItem>('SELECT id, type, payload, created_at as createdAt FROM sync_queue ORDER BY created_at ASC');
}

export async function removeFromQueue(id: string) {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM sync_queue WHERE id = ?', id);
}

export async function saveCache(key: string, value: unknown) {
  const db = await getDatabase();
  await db.runAsync('INSERT OR REPLACE INTO cache_entries (cache_key, payload, updated_at) VALUES (?, ?, ?)', key, JSON.stringify(value), new Date().toISOString());
}

export async function getCache<T>(key: string): Promise<T | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ payload: string }>('SELECT payload FROM cache_entries WHERE cache_key = ?', key);
  return row ? JSON.parse(row.payload) as T : null;
}
