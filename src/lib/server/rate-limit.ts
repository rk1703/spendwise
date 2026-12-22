/** Sliding-window limiter held in memory, so each server instance counts separately. */
export function createRateLimiter(limit: number, windowMs: number) {
  const hits = new Map<string, number[]>();

  return function allow(key: string, now = Date.now()): boolean {
    for (const [k, times] of hits) {
      if (times[times.length - 1] <= now - windowMs) hits.delete(k);
    }
    const recent = (hits.get(key) ?? []).filter(t => t > now - windowMs);
    if (recent.length >= limit) return false;
    recent.push(now);
    hits.set(key, recent);
    return true;
  };
}
