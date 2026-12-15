import type { MiddlewareHandler } from 'hono';
import type { HonoVariables, WorkerBindings } from '../types.js';
import { sha256Hex, verifyJwt } from '../utils/crypto.js';
import { getAnonymousQuota, getOrRefreshUserQuota } from '../services/quota-db.js';

export const resolveActorMiddleware: MiddlewareHandler<{
  Bindings: WorkerBindings;
  Variables: HonoVariables;
}> = async (c, next) => {
  const authHeader = c.req.header('Authorization');
  const rawDeviceId = c.req.header('X-Device-Id')?.trim();
  const salt = c.env.DEVICE_HASH_SALT || 'sellpilot-default-salt';

  const deviceHash =
    rawDeviceId && rawDeviceId.length >= 8 && rawDeviceId.length <= 128
      ? await sha256Hex(`${rawDeviceId}:${salt}`)
      : null;

  if (authHeader?.startsWith('Bearer ')) {
    const token = authHeader.slice('Bearer '.length).trim();
    const jwtSecret = c.env.JWT_SECRET;
    if (jwtSecret) {
      const payload = await verifyJwt(token, jwtSecret);
      if (payload) {
        const userQuota = await getOrRefreshUserQuota(c.env.DB, payload.sub, payload.email);
        c.set('actor', {
          authenticated: true,
          userId: payload.sub,
          email: payload.email,
          deviceHash,
          tier: userQuota.tier,
          status: userQuota.status,
          quota: userQuota.snapshot
        });
        await next();
        return;
      }
    }
  }

  if (!deviceHash) {
    return c.json(
      {
        code: 'MISSING_IDENTITY',
        message: 'Provide either a valid Bearer token or an X-Device-Id header (min 8 chars).'
      },
      401
    );
  }

  const anonQuota = await getAnonymousQuota(c.env.DB, deviceHash);
  c.set('actor', {
    authenticated: false,
    userId: null,
    email: null,
    deviceHash,
    tier: 'anonymous',
    status: 'active',
    quota: anonQuota
  });
  await next();
};

export const requireAuthenticatedMiddleware: MiddlewareHandler<{
  Bindings: WorkerBindings;
  Variables: HonoVariables;
}> = async (c, next) => {
  const actor = c.get('actor');
  if (!actor?.authenticated || !actor.userId || !actor.email) {
    return c.json(
      {
        code: 'AUTH_REQUIRED',
        message: 'Please sign in first to continue with billing or account settings.'
      },
      401
    );
  }
  await next();
};

export const requireQuotaMiddleware: MiddlewareHandler<{
  Bindings: WorkerBindings;
  Variables: HonoVariables;
}> = async (c, next) => {
  const actor = c.get('actor');
  if (actor.quota.quotaRemaining <= 0) {
    return c.json(
      {
        code: 'QUOTA_EXCEEDED',
        message: actor.authenticated
          ? 'Kuota bulanan Anda telah habis. Upgrade ke Pro untuk melanjutkan tanpa hambatan.'
          : '5 aksi uji coba gratis Anda telah terpakai. Login gratis untuk membuka 15 aksi tambahan (20/bulan).',
        quota: actor.quota
      },
      402
    );
  }
  await next();
};
