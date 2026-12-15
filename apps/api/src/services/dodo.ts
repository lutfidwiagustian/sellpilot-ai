import type { CheckoutSessionResponse } from '@sellpilot/shared';
import { hmacSha256Base64, timingSafeEqualString } from '../utils/crypto.js';

export async function createDodoCheckoutSession(params: {
  apiKey: string;
  baseUrl: string;
  environment?: string;
  productIdPro?: string;
  productIdShop?: string;
  plan: 'pro_usd' | 'shop_usd';
  userId: string;
  email: string;
  returnUrl: string;
}): Promise<CheckoutSessionResponse> {
  if (!params.apiKey) {
    throw new Error('DODO_API_KEY is not configured.');
  }

  const orderId = `SPDODO-${params.plan}-${params.userId}-${Date.now()}`;
  if (params.environment === 'development' && params.apiKey.startsWith('dodo_test_mock')) {
    return {
      provider: 'dodo',
      plan: params.plan,
      orderId,
      checkoutUrl: `https://test.checkout.dodopayments.com/session/${orderId}`
    };
  }

  const productId =
    params.plan === 'shop_usd'
      ? params.productIdShop || 'pdt_sellpilot_shop_usd'
      : params.productIdPro || 'pdt_sellpilot_pro_usd';

  const response = await fetch(`${params.baseUrl.replace(/\/$/, '')}/subscriptions`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${params.apiKey}`
    },
    body: JSON.stringify({
      billing: { country: 'US' },
      customer: {
        email: params.email,
        name: params.email.split('@')[0] || 'SellPilot Seller'
      },
      product_id: productId,
      quantity: 1,
      payment_link: true,
      return_url: params.returnUrl,
      metadata: {
        user_id: params.userId,
        plan: params.plan,
        order_id: orderId
      }
    })
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Dodo Payments API error (${response.status}): ${errText.slice(0, 180)}`);
  }

  const data = (await response.json()) as {
    subscription_id?: string;
    payment_link?: string;
  };
  if (!data.payment_link) {
    throw new Error('Dodo Payments did not return a payment_link.');
  }

  return {
    provider: 'dodo',
    plan: params.plan,
    orderId: data.subscription_id ?? orderId,
    checkoutUrl: data.payment_link
  };
}

export async function cancelDodoSubscriptionAtPeriodEnd(params: {
  apiKey: string;
  baseUrl: string;
  environment?: string;
  subscriptionId: string;
}): Promise<boolean> {
  if (!params.apiKey || !params.subscriptionId) {
    return false;
  }
  if (params.environment === 'development' && params.apiKey.startsWith('dodo_test_mock')) {
    return true;
  }

  const response = await fetch(
    `${params.baseUrl.replace(/\/$/, '')}/subscriptions/${encodeURIComponent(params.subscriptionId)}`,
    {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${params.apiKey}`
      },
      body: JSON.stringify({
        cancel_at_next_billing_date: true
      })
    }
  );
  return response.ok;
}

/**
 * Verifies Standard Webhooks HMAC-SHA256 signature used by Dodo Payments:
 * signed message = `${webhookId}.${webhookTimestamp}.${rawBody}`
 * header `webhook-signature` contains space-separated `v1,<base64>` entries.
 */
export async function verifyDodoWebhookSignature(params: {
  webhookId: string | undefined;
  webhookTimestamp: string | undefined;
  webhookSignature: string | undefined;
  rawBody: string;
  secret: string;
  maxToleranceSeconds?: number;
}): Promise<boolean> {
  const {
    webhookId,
    webhookTimestamp,
    webhookSignature,
    rawBody,
    secret,
    maxToleranceSeconds = 300
  } = params;

  if (!webhookId || !webhookTimestamp || !webhookSignature || !secret) {
    return false;
  }

  const tsNum = Number(webhookTimestamp);
  if (!Number.isFinite(tsNum)) {
    return false;
  }

  const nowSeconds = Math.floor(Date.now() / 1000);
  if (Math.abs(nowSeconds - tsNum) > maxToleranceSeconds) {
    return false;
  }

  const signedContent = `${webhookId}.${webhookTimestamp}.${rawBody}`;
  const expectedB64 = await hmacSha256Base64(secret, signedContent);

  const candidates = webhookSignature.split(' ').map((part) => part.trim());
  for (const candidate of candidates) {
    const [version, sigValue] = candidate.split(',');
    if (version === 'v1' && sigValue && timingSafeEqualString(sigValue, expectedB64)) {
      return true;
    }
  }

  return false;
}
