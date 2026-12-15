import { Hono } from 'hono';
import {
  CancelSubscriptionRequestSchema,
  DodoCheckoutRequestSchema,
  MidtransCheckoutRequestSchema,
  type CancelSubscriptionResponse
} from '@sellpilot/shared';
import type { HonoVariables, WorkerBindings } from '../types.js';
import { requireAuthenticatedMiddleware, resolveActorMiddleware } from '../middleware/auth.js';
import { createMidtransSnapSession } from '../services/midtrans.js';
import {
  cancelDodoSubscriptionAtPeriodEnd,
  createDodoCheckoutSession
} from '../services/dodo.js';
import { cancelUserSubscription } from '../services/quota-db.js';

export const checkoutRouter = new Hono<{
  Bindings: WorkerBindings;
  Variables: HonoVariables;
}>();

checkoutRouter.post(
  '/midtrans',
  resolveActorMiddleware,
  requireAuthenticatedMiddleware,
  async (c) => {
    const rawBody = await c.req.json().catch(() => ({}));
    const parsed = MidtransCheckoutRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json({ code: 'VALIDATION_ERROR', message: 'Invalid Midtrans checkout payload.' }, 400);
    }

    const actor = c.get('actor');
    const returnUrl = parsed.data.returnUrl ?? `${c.env.APP_WEB_URL ?? 'https://sellpilot.ai'}/?billing=success`;

    try {
      const session = await createMidtransSnapSession({
        serverKey: c.env.MIDTRANS_SERVER_KEY,
        isProduction: c.env.MIDTRANS_IS_PRODUCTION === 'true',
        environment: c.env.ENVIRONMENT,
        userId: actor.userId!,
        email: actor.email!,
        returnUrl
      });
      return c.json(session);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create Midtrans checkout.';
      return c.json({ code: 'CHECKOUT_ERROR', message }, 502);
    }
  }
);

checkoutRouter.post(
  '/dodo',
  resolveActorMiddleware,
  requireAuthenticatedMiddleware,
  async (c) => {
    const rawBody = await c.req.json().catch(() => null);
    const parsed = DodoCheckoutRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json({ code: 'VALIDATION_ERROR', message: 'Invalid Dodo checkout payload.' }, 400);
    }

    const actor = c.get('actor');
    const returnUrl = parsed.data.returnUrl ?? `${c.env.APP_WEB_URL ?? 'https://sellpilot.ai'}/?billing=success`;

    try {
      const session = await createDodoCheckoutSession({
        apiKey: c.env.DODO_API_KEY,
        baseUrl: c.env.DODO_API_BASE_URL ?? 'https://test.dodopayments.com',
        environment: c.env.ENVIRONMENT,
        productIdPro: c.env.DODO_PRODUCT_PRO_USD,
        productIdShop: c.env.DODO_PRODUCT_SHOP_USD,
        plan: parsed.data.plan,
        userId: actor.userId!,
        email: actor.email!,
        returnUrl
      });
      return c.json(session);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create Dodo checkout.';
      return c.json({ code: 'CHECKOUT_ERROR', message }, 502);
    }
  }
);

checkoutRouter.post(
  '/cancel',
  resolveActorMiddleware,
  requireAuthenticatedMiddleware,
  async (c) => {
    const rawText = await c.req.text();
    let rawBody: unknown = {};
    if (rawText.trim().length > 0) {
      try {
        rawBody = JSON.parse(rawText);
      } catch {
        return c.json({ code: 'VALIDATION_ERROR', message: 'Invalid cancel subscription payload.' }, 400);
      }
    }

    const parsed = CancelSubscriptionRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return c.json(
        {
          code: 'VALIDATION_ERROR',
          message: parsed.error.issues[0]?.message ?? 'Invalid cancel subscription payload.'
        },
        400
      );
    }

    const actor = c.get('actor');
    const cancelResult = await cancelUserSubscription(c.env.DB, actor.userId!);

    let providerSynced = true;
    if (
      cancelResult.paymentProvider === 'dodo' &&
      cancelResult.externalSubscriptionId &&
      c.env.DODO_API_KEY
    ) {
      try {
        providerSynced = await cancelDodoSubscriptionAtPeriodEnd({
          apiKey: c.env.DODO_API_KEY,
          baseUrl: c.env.DODO_API_BASE_URL ?? 'https://test.dodopayments.com',
          environment: c.env.ENVIRONMENT,
          subscriptionId: cancelResult.externalSubscriptionId
        });
      } catch {
        providerSynced = false;
      }
    }

    const response: CancelSubscriptionResponse = {
      ok: true,
      status: 'canceled',
      accessValidUntil: cancelResult.accessValidUntil,
      providerSynced,
      message:
        'Langganan berhasil dibatalkan dalam 1 klik. Akses Pro Anda tetap aktif hingga akhir periode berjalan tanpa tagihan berikutnya.'
    };
    return c.json(response);
  }
);
