import { HttpError } from "./errors";

const hits = new Map<string, number[]>();

export function rateLimit(key: string, limit: number, windowMs: number) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((stamp) => now - stamp < windowMs);
  if (recent.length >= limit) {
    throw new HttpError(429, "Too many lookups. Wait a moment.", "rate_limited");
  }
  recent.push(now);
  hits.set(key, recent);
}

export function resetLimits() {
  hits.clear();
}
