import * as SQLite from 'expo-sqlite';

export type QueueStatus = 'pending' | 'rejected';

export type QueueItem = {
  id: string;
  type: 'sales_order' | 'complete_visit';
  payload: string;
  createdAt: string;
  attempts: number;
  status: QueueStatus;
  lastError: string | null;
};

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

  // Phones already in the field carry the original 4-column table, and
  // CREATE TABLE IF NOT EXISTS will not add columns to it.
  const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(sync_queue)');
  const existing = new Set(columns.map((column) => column.name));
  if (!existing.has('attempts')) {
    await db.execAsync('ALTER TABLE sync_queue ADD COLUMN attempts INTEGER NOT NULL DEFAULT 0');
  }
  if (!existing.has('status')) {
    await db.execAsync("ALTER TABLE sync_queue ADD COLUMN status TEXT NOT NULL DEFAULT 'pending'");
  }
  if (!existing.has('last_error')) {
    await db.execAsync('ALTER TABLE sync_queue ADD COLUMN last_error TEXT');
  }

  return db;
}

const SELECT =
  'SELECT id, type, payload, created_at as createdAt, attempts, status, last_error as lastError FROM sync_queue';

export async function addToQueue(item: Pick<QueueItem, 'id' | 'type' | 'payload' | 'createdAt'>) {
  const db = await getDatabase();
  await db.runAsync(
    "INSERT INTO sync_queue (id, type, payload, created_at, attempts, status) VALUES (?, ?, ?, ?, 0, 'pending')",
    item.id,
    item.type,
    item.payload,
    item.createdAt,
  );
}

/** Records still worth sending. Rejected ones are excluded so they cannot block. */
export async function listQueue() {
  const db = await getDatabase();
  return db.getAllAsync<QueueItem>(
    `${SELECT} WHERE status = 'pending' ORDER BY created_at ASC`,
  );
}

/** Records the server refused. They need a person to decide what happens next. */
export async function listRejected() {
  const db = await getDatabase();
  return db.getAllAsync<QueueItem>(
    `${SELECT} WHERE status = 'rejected' ORDER BY created_at ASC`,
  );
}

export async function removeFromQueue(id: string) {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM sync_queue WHERE id = ?', id);
}

/** Park an item the server permanently refused, keeping the reason for the rep. */
export async function markRejected(id: string, reason: string) {
  const db = await getDatabase();
  await db.runAsync(
    "UPDATE sync_queue SET status = 'rejected', last_error = ?, attempts = attempts + 1 WHERE id = ?",
    reason,
    id,
  );
}

/** Count a failed attempt without parking the item (transient failures). */
export async function recordAttempt(id: string, reason: string) {
  const db = await getDatabase();
  await db.runAsync(
    'UPDATE sync_queue SET attempts = attempts + 1, last_error = ? WHERE id = ?',
    reason,
    id,
  );
}

export async function retryRejected(id: string) {
  const db = await getDatabase();
  await db.runAsync(
    "UPDATE sync_queue SET status = 'pending', last_error = NULL WHERE id = ?",
    id,
  );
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
