const MAX_ENTRIES = 500;

const entries = new Map<string, { data: unknown; expires: number }>();

/** Pass `isValid` to check the type of the stored value. Without it, the caller promises the value is a T. */
export function getCached<T>(key: string, isValid?: (data: unknown) => data is T): T | null {
  const hit = entries.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expires) {
    entries.delete(key);
    return null;
  }
  if (isValid) return isValid(hit.data) ? hit.data : null;
  return hit.data as T;
}

export function setCache(key: string, data: unknown, ttlMs: number): void {
  // When full, drop the entry that was added first.
  if (entries.size > MAX_ENTRIES) {
    const oldest = entries.keys().next().value;
    if (oldest) entries.delete(oldest);
  }
  entries.set(key, { data, expires: Date.now() + ttlMs });
}

/** For tests: forget everything, so one test cannot get an answer cached by another. */
export function clearCache(): void {
  entries.clear();
}
