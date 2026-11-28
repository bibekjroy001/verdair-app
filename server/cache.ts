const MAX_ENTRIES = 500;

const entries = new Map<string, { data: unknown; expires: number }>();

export function getCached<T>(key: string): T | null {
  const hit = entries.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expires) {
    entries.delete(key);
    return null;
  }
  return hit.data as T;
}

export function setCache(key: string, data: unknown, ttlMs: number): void {
  if (entries.size > MAX_ENTRIES) {
    const oldest = entries.keys().next().value;
    if (oldest) entries.delete(oldest);
  }
  entries.set(key, { data, expires: Date.now() + ttlMs });
}
