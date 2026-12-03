/** Small in-memory cache. Drops the oldest entry when full; failures are not cached. */
export function memoize<T>(load: (key: string) => Promise<T>, max = 500): (key: string) => Promise<T> {
  const entries = new Map<string, Promise<T>>();
  return (key) => {
    const hit = entries.get(key);
    if (hit) return hit;
    const pending = load(key);
    entries.set(key, pending);
    if (entries.size > max) entries.delete(entries.keys().next().value as string);
    pending.catch(() => entries.delete(key));
    return pending;
  };
}
