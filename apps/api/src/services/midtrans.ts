import { PLAN_CATALOG, type CheckoutSessionResponse } from '@sellpilot/shared';
import { sha512Hex, timingSafeEqualString } from '../utils/crypto.js';

export interface MidtransNotificationPayload {
  transaction_id?: string;
  order_id: string;
  status_code: string;
  gross_amount: string;
  signature_key: string;
  transaction_status: string;
  fraud_status?: string;
  custom_field1?: string;
}

export async function createMidtransSnapSession(params: {
  serverKey: string;
  isProduction: boolean;
  environment?: string;
  userId: string;
  email: string;
  returnUrl: string;
}): Promise<CheckoutSessionResponse> {
  if (!params.serverKey) {
    throw new Error('MIDTRANS_SERVER_KEY is not configured.');
  }

  const amount = PLAN_CATALOG.pro_idr.priceAmount;
  const orderId = `SPIDR-${params.userId}-${Date.now()}`;

  if (params.environment === 'development' && params.serverKey.startsWith('SB-Mid-server-mock')) {
    return {
      provider: 'midtrans',
      plan: 'pro_idr',
      orderId,
      snapToken: `mock_snap_${orderId}`,
      checkoutUrl: `https://app.sandbox.midtrans.com/snap/v2/vtweb/mock_${orderId}`
    };
  }

  const snapEndpoint = params.isProduction
    ? 'https://app.midtrans.com/snap/v1/transactions'
    : 'https://app.sandbox.midtrans.com/snap/v1/transactions';

  const authHeader = `Basic ${btoa(`${params.serverKey}:`)}`;
  const response = await fetch(snapEndpoint, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      Authorization: authHeader
    },
    body: JSON.stringify({
      transaction_details: {
        order_id: orderId,
        gross_amount: amount
      },
      item_details: [
        {
          id: 'pro_idr_monthly',
          price: amount,
          quantity: 1,
          name: 'SellPilot AI Pro Indonesia (30 Hari - Tanpa Auto-Renew Diam-Diam)'
        }
      ],
      customer_details: {
        email: params.email
      },
      custom_field1: params.userId,
      callbacks: {
        finish: params.returnUrl
      }
    })
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`Midtrans Snap error (${response.status}): ${errText.slice(0, 180)}`);
  }

  const data = (await response.json()) as { token: string; redirect_url: string };
  return {
    provider: 'midtrans',
    plan: 'pro_idr',
    orderId,
    snapToken: data.token,
    checkoutUrl: data.redirect_url
  };
}

export async function verifyMidtransSignature(
  payload: MidtransNotificationPayload,
  serverKey: string
): Promise<boolean> {
  if (
    !serverKey ||
    !payload.order_id ||
    !payload.status_code ||
    !payload.gross_amount ||
    !payload.signature_key
  ) {
    return false;
  }
  const raw = `${payload.order_id}${payload.status_code}${payload.gross_amount}${serverKey}`;
  const expected = await sha512Hex(raw);
  return timingSafeEqualString(payload.signature_key.toLowerCase(), expected.toLowerCase());
}

export function extractUserIdFromMidtransPayload(
  payload: MidtransNotificationPayload
): string | null {
  if (payload.custom_field1 && payload.custom_field1.trim().length > 3) {
    return payload.custom_field1.trim();
  }
  // Order format: SPIDR-<userId>-<timestamp>
  const match = /^SPIDR-(.+)-(\d{10,15})$/.exec(payload.order_id);
  return match?.[1] ?? null;
}
