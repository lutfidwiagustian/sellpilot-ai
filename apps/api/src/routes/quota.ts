import { Hono } from 'hono';
import { BrandProfileSchema, isPaidProPlan } from '@sellpilot/shared';
import type { HonoVariables, WorkerBindings } from '../types.js';
import { requireAuthenticatedMiddleware, resolveActorMiddleware } from '../middleware/auth.js';
import { getUserBrandProfile, upsertUserBrandProfile } from '../services/quota-db.js';

export const quotaRouter = new Hono<{
  Bindings: WorkerBindings;
  Variables: HonoVariables;
}>();

quotaRouter.get('/', resolveActorMiddleware, (c) => {
  const actor = c.get('actor');
  return c.json(actor.quota);
});

quotaRouter.get(
  '/brand-profile',
  resolveActorMiddleware,
  requireAuthenticatedMiddleware,
  async (c) => {
    const actor = c.get('actor');
    if (!actor.userId || !isPaidProPlan(actor.tier)) {
      return c.json(
        {
          code: 'PRO_REQUIRED',
          message: 'Brand Voice Memory tersedia untuk pengguna Pro.'
        },
        403
      );
    }
    const profile = await getUserBrandProfile(c.env.DB, actor.userId);
    return c.json({
      profile: profile ?? {
        shopName: '',
        tonePreference: 'friendly',
        returnPolicySummary: '',
        customInstructions: ''
      }
    });
  }
);

quotaRouter.put(
  '/brand-profile',
  resolveActorMiddleware,
  requireAuthenticatedMiddleware,
  async (c) => {
    const actor = c.get('actor');
    if (!actor.userId || !isPaidProPlan(actor.tier)) {
      return c.json(
        {
          code: 'PRO_REQUIRED',
          message: 'Brand Voice Memory tersedia untuk pengguna Pro.'
        },
        403
      );
    }

    const rawBody = await c.req.json().catch(() => null);
    const parsed = BrandProfileSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message ?? 'Invalid brand profile.'
        },
        400
      );
    }

    await upsertUserBrandProfile(c.env.DB, actor.userId, parsed.data);
    return c.json({ ok: true, profile: parsed.data });
  }
);
