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

const QUEUE_KEY = 'pharmaflow_sync_queue';
const CACHE_PREFIX = 'pharmaflow_cache_';
const memory = new Map<string, string>();

function storage() {
  return typeof window === 'undefined' ? null : window.localStorage;
}

function read<T>(key: string, fallback: T): T {
  try {
    const value = storage()?.getItem(key) ?? memory.get(key);
    return value ? JSON.parse(value) as T : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  const serialized = JSON.stringify(value);
  try {
    storage()?.setItem(key, serialized);
  } catch {
    memory.set(key, serialized);
  }
}

/** Older browser queues predate the status fields — normalise on read. */
function normalise(item: Partial<QueueItem>): QueueItem {
  return {
    id: item.id!,
    type: item.type!,
    payload: item.payload!,
    createdAt: item.createdAt!,
    attempts: item.attempts ?? 0,
    status: item.status ?? 'pending',
    lastError: item.lastError ?? null,
  };
}

function all() {
  return read<Array<Partial<QueueItem>>>(QUEUE_KEY, []).map(normalise);
}

function persist(items: QueueItem[]) {
  write(QUEUE_KEY, items);
}

function update(id: string, change: Partial<QueueItem>) {
  persist(all().map((item) => (item.id === id ? { ...item, ...change } : item)));
}

/** Browser equivalent of the device SQLite queue. Native builds use SQLite. */
export async function addToQueue(item: Pick<QueueItem, 'id' | 'type' | 'payload' | 'createdAt'>) {
  persist([...all(), normalise(item)]);
}

export async function listQueue() {
  return all()
    .filter((item) => item.status === 'pending')
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
}

export async function listRejected() {
  return all()
    .filter((item) => item.status === 'rejected')
    .sort((left, right) => left.createdAt.localeCompare(right.createdAt));
}

export async function removeFromQueue(id: string) {
  persist(all().filter((item) => item.id !== id));
}

export async function markRejected(id: string, reason: string) {
  const current = all().find((item) => item.id === id);
  update(id, {
    status: 'rejected',
    lastError: reason,
    attempts: (current?.attempts ?? 0) + 1,
  });
}

export async function recordAttempt(id: string, reason: string) {
  const current = all().find((item) => item.id === id);
  update(id, { lastError: reason, attempts: (current?.attempts ?? 0) + 1 });
}

export async function retryRejected(id: string) {
  update(id, { status: 'pending', lastError: null });
}

export async function saveCache(key: string, value: unknown) {
  write(`${CACHE_PREFIX}${key}`, value);
}

export async function getCache<T>(key: string): Promise<T | null> {
  return read<T | null>(`${CACHE_PREFIX}${key}`, null);
}
