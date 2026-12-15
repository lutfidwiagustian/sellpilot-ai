import type { MiddlewareHandler } from 'hono';
import type { HonoVariables, WorkerBindings } from '../types.js';

interface RateWindow {
  count: number;
  resetAt: number;
}

const isolateBuckets = new Map<string, RateWindow>();
const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_MINUTE = 15;

export const aiRateLimitMiddleware: MiddlewareHandler<{
  Bindings: WorkerBindings;
  Variables: HonoVariables;
}> = async (c, next) => {
  const actor = c.get('actor');
  const ip = c.req.header('CF-Connecting-IP') ?? 'local';
  const bucketKey = actor?.userId ?? actor?.deviceHash ?? ip;
  const now = Date.now();

  // Opportunistic cleanup so isolate map stays bounded
  if (isolateBuckets.size > 2000) {
    for (const [k, v] of isolateBuckets) {
      if (v.resetAt <= now) isolateBuckets.delete(k);
    }
  }

  const existing = isolateBuckets.get(bucketKey);
  if (!existing || existing.resetAt <= now) {
    isolateBuckets.set(bucketKey, { count: 1, resetAt: now + WINDOW_MS });
  } else if (existing.count >= MAX_REQUESTS_PER_MINUTE) {
    return c.json(
      {
        code: 'RATE_LIMITED',
        message: 'Terlalu banyak permintaan dalam 1 menit. Tunggu beberapa detik sebelum mencoba lagi.'
      },
      429
    );
  } else {
    existing.count += 1;
  }

  await next();
};
