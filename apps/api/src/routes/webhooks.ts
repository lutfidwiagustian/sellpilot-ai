import { Hono } from 'hono';
import type { EntitlementStatus, PlanId } from '@sellpilot/shared';
import type { HonoVariables, WorkerBindings } from '../types.js';
import {
  extractUserIdFromMidtransPayload,
  verifyMidtransSignature,
  type MidtransNotificationPayload
} from '../services/midtrans.js';
import { verifyDodoWebhookSignature } from '../services/dodo.js';
import { applyVerifiedWebhookEntitlement } from '../services/quota-db.js';

export const webhooksRouter = new Hono<{
  Bindings: WorkerBindings;
  Variables: HonoVariables;
}>();

webhooksRouter.post('/midtrans', async (c) => {
  const payload = (await c.req.json().catch(() => null)) as MidtransNotificationPayload | null;
  if (!payload) {
    return c.json({ code: 'INVALID_JSON', message: 'Malformed Midtrans JSON payload.' }, 400);
  }

  const isValidSig = await verifyMidtransSignature(payload, c.env.MIDTRANS_SERVER_KEY);
  if (!isValidSig) {
    return c.json({ code: 'INVALID_SIGNATURE', message: 'Invalid Midtrans SHA-512 signature.' }, 401);
  }

  const userId = extractUserIdFromMidtransPayload(payload);
  if (!userId) {
    return c.json({ code: 'MISSING_USER', message: 'Cannot resolve user_id from Midtrans order.' }, 400);
  }

  const txStatus = payload.transaction_status;
  const fraudOk = !payload.fraud_status || payload.fraud_status === 'accept';

  let nextStatus: EntitlementStatus | null = null;
  if ((txStatus === 'settlement' || txStatus === 'capture') && fraudOk) {
    nextStatus = 'active';
  } else if (txStatus === 'cancel' || txStatus === 'expire' || txStatus === 'deny') {
    nextStatus = 'canceled';
  }

  if (!nextStatus) {
    // Pending / intermediate notifications are acknowledged without mutating entitlements
    return c.json({ ok: true, ignored: true, status: txStatus });
  }

  const eventId = `midtrans:${payload.transaction_id ?? payload.order_id}:${txStatus}`;
  const applied = await applyVerifiedWebhookEntitlement(c.env.DB, {
    eventId,
    provider: 'midtrans',
    userId,
    plan: 'pro_idr',
    status: nextStatus,
    externalSubscriptionId: payload.order_id
  });

  return c.json({ ok: true, duplicate: applied.duplicate, plan: 'pro_idr', status: nextStatus });
});

interface DodoWebhookPayload {
  type?: string;
  data?: {
    subscription_id?: string;
    payment_id?: string;
    status?: string;
    metadata?: {
      user_id?: string;
      plan?: string;
    };
  };
}

webhooksRouter.post('/dodo', async (c) => {
  const rawBody = await c.req.text();
  const webhookId = c.req.header('webhook-id');
  const webhookTimestamp = c.req.header('webhook-timestamp');
  const webhookSignature = c.req.header('webhook-signature');

  const isValidSig = await verifyDodoWebhookSignature({
    webhookId,
    webhookTimestamp,
    webhookSignature,
    rawBody,
    secret: c.env.DODO_WEBHOOK_SECRET
  });

  if (!isValidSig) {
    return c.json({ code: 'INVALID_SIGNATURE', message: 'Invalid Dodo webhook signature.' }, 401);
  }

  let parsed: DodoWebhookPayload;
  try {
    parsed = JSON.parse(rawBody) as DodoWebhookPayload;
  } catch {
    return c.json({ code: 'INVALID_JSON', message: 'Malformed Dodo JSON payload.' }, 400);
  }

  const userId = parsed.data?.metadata?.user_id?.trim();
  if (!userId) {
    return c.json({ code: 'MISSING_USER', message: 'Missing metadata.user_id in Dodo webhook.' }, 400);
  }

  const rawPlan = parsed.data?.metadata?.plan;
  const plan: PlanId = rawPlan === 'shop_usd' ? 'shop_usd' : 'pro_usd';
  const eventType = (parsed.type ?? '').toLowerCase();

  let nextStatus: EntitlementStatus = 'active';
  if (eventType.includes('cancel') || eventType.includes('expired')) {
    nextStatus = 'canceled';
  } else if (eventType.includes('failed') || eventType.includes('past_due')) {
    nextStatus = 'past_due';
  }

  const externalId =
    parsed.data?.subscription_id ?? parsed.data?.payment_id ?? webhookId ?? `dodo_${Date.now()}`;

  const applied = await applyVerifiedWebhookEntitlement(c.env.DB, {
    eventId: `dodo:${webhookId}`,
    provider: 'dodo',
    userId,
    plan,
    status: nextStatus,
    externalSubscriptionId: externalId
  });

  return c.json({ ok: true, duplicate: applied.duplicate, plan, status: nextStatus });
});
