import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../index.js';
import type { WorkerBindings } from '../types.js';
import { hmacSha256Base64, sha512Hex } from '../utils/crypto.js';
import { buildSeoPrompts, streamGeminiJson } from '../services/gemini.js';

class SqliteD1PreparedStatement {
  private boundValues: unknown[] = [];

  constructor(
    private readonly sqlite: DatabaseSync,
    private readonly query: string
  ) {}

  bind(...values: unknown[]): SqliteD1PreparedStatement {
    const clone = new SqliteD1PreparedStatement(this.sqlite, this.query);
    clone.boundValues = values.map((v) => (v === undefined ? null : v));
    return clone;
  }

  private normalizeSql(): string {
    // Convert ?1, ?2 positional params to standard SQLite ?1, ?2 (supported natively by SQLite!)
    return this.query;
  }

  async first<T = Record<string, unknown>>(): Promise<T | null> {
    const stmt = this.sqlite.prepare(this.normalizeSql());
    const row = stmt.get(...(this.boundValues as Array<string | number | null>)) as T | undefined;
    return row ?? null;
  }

  async run(): Promise<D1Result<Record<string, unknown>>> {
    const stmt = this.sqlite.prepare(this.normalizeSql());
    const res = stmt.run(...(this.boundValues as Array<string | number | null>));
    return {
      results: [],
      success: true,
      meta: {
        duration: 0,
        size_after: 0,
        rows_read: 0,
        rows_written: Number(res.changes ?? 0),
        last_row_id: Number(res.lastInsertRowid ?? 0),
        changed_db: Number(res.changes ?? 0) > 0,
        changes: Number(res.changes ?? 0)
      }
    };
  }
}

function createTestD1(): D1Database {
  const sqlite = new DatabaseSync(':memory:');
  const migrationsDir = resolve(__dirname, '../../migrations');
  const migrationFiles = readdirSync(migrationsDir)
    .filter((file) => file.endsWith('.sql'))
    .sort((a, b) => a.localeCompare(b));

  for (const file of migrationFiles) {
    const sql = readFileSync(resolve(migrationsDir, file), 'utf-8');
    sqlite.exec(sql);
  }

  const db = {
    prepare(query: string) {
      return new SqliteD1PreparedStatement(sqlite, query) as unknown as D1PreparedStatement;
    },
    async batch<T = unknown>(statements: D1PreparedStatement[]): Promise<D1Result<T>[]> {
      sqlite.exec('BEGIN TRANSACTION');
      try {
        const out: D1Result<T>[] = [];
        for (const stmt of statements) {
          const r = await stmt.run();
          out.push(r as unknown as D1Result<T>);
        }
        sqlite.exec('COMMIT');
        return out;
      } catch (err) {
        sqlite.exec('ROLLBACK');
        throw err;
      }
    },
    async exec(rawSql: string): Promise<D1ExecResult> {
      sqlite.exec(rawSql);
      return { count: 1, duration: 0 };
    },
    async dump(): Promise<ArrayBuffer> {
      return new ArrayBuffer(0);
    }
  };

  return db as unknown as D1Database;
}

function createTestEnv(): WorkerBindings {
  return {
    DB: createTestD1(),
    ENVIRONMENT: 'development',
    APP_WEB_URL: 'http://localhost:5173',
    MIDTRANS_IS_PRODUCTION: 'false',
    DODO_API_BASE_URL: 'https://test.dodopayments.com',
    GEMINI_API_KEY: 'mock-dev-key',
    JWT_SECRET: 'unit-test-jwt-secret-32-chars-minimum',
    DEVICE_HASH_SALT: 'unit-test-device-salt',
    MIDTRANS_SERVER_KEY: 'SB-Mid-server-mock-secret',
    DODO_API_KEY: 'dodo_test_mock_key',
    DODO_WEBHOOK_SECRET: 'whsec_c2VsbHBpbG90X2RvZG9fdGVzdF9zZWNyZXRfMzJieXRlcw=='
  };
}

async function loginViaEmailOtp(
  app: ReturnType<typeof createApp>,
  env: WorkerBindings,
  email: string,
  countryCode: 'ID' | 'US'
): Promise<{ token: string; user: { id: string; email: string } }> {
  const reqCodeRes = await app.request(
    '/api/v1/auth/email/request-code',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email })
    },
    env
  );
  expect(reqCodeRes.status).toBe(200);
  const codeData = (await reqCodeRes.json()) as { devPreviewCode?: string };
  expect(codeData.devPreviewCode).toMatch(/^\d{6}$/);

  const verifyRes = await app.request(
    '/api/v1/auth/email',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email,
        verificationCode: codeData.devPreviewCode,
        countryCode
      })
    },
    env
  );
  expect(verifyRes.status).toBe(200);
  return (await verifyRes.json()) as { token: string; user: { id: string; email: string } };
}

describe('SellPilot AI Cloudflare Worker API + D1 Integration', () => {
  it('enforces exact 5-action anonymous trial quota in D1 and blocks the 6th action with HTTP 402', async () => {
    const app = createApp();
    const env = createTestEnv();
    const headers = {
      'Content-Type': 'application/json',
      'X-Device-Id': 'device_anon_test_123456'
    };

    const initialQuotaRes = await app.request('/api/v1/quota', { headers }, env);
    expect(initialQuotaRes.status).toBe(200);
    const initialQuota = (await initialQuotaRes.json()) as { quotaRemaining: number };
    expect(initialQuota.quotaRemaining).toBe(5);

    for (let i = 1; i <= 5; i++) {
      const res = await app.request(
        '/api/v1/optimize',
        {
          method: 'POST',
          headers,
          body: JSON.stringify({
            platform: 'etsy',
            title: `Handmade Leather Wallet #${i}`
          })
        },
        env
      );
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toContain('text/event-stream');
      const sseBody = await res.text();
      expect(sseBody).toContain('event: chunk');
      expect(sseBody).toContain('event: done');
      expect(sseBody).toContain('"modelUsed":"gemini-3.5-flash-lite"');
    }

    // 6th anonymous request MUST be rejected before calling Gemini
    const blockedRes = await app.request(
      '/api/v1/optimize',
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          platform: 'etsy',
          title: 'Handmade Leather Wallet #6'
        })
      },
      env
    );
    expect(blockedRes.status).toBe(402);
    const blockedBody = (await blockedRes.json()) as { code: string };
    expect(blockedBody.code).toBe('QUOTA_EXCEEDED');
  });

  it('unlocks 20 monthly actions after login and upgrades to pro_idr via verified Midtrans SHA-512 webhook while rejecting forged signatures', async () => {
    const app = createApp();
    const env = createTestEnv();

    // 1. Login via Google dev token -> 20 free actions
    const authRes = await app.request(
      '/api/v1/auth/google',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          idToken: 'dev_google_seller@tokoku.co.id',
          countryCode: 'ID'
        })
      },
      env
    );
    expect(authRes.status).toBe(200);
    const authData = (await authRes.json()) as {
      token: string;
      user: { id: string };
      quota: { quotaLimit: number; tier: string };
    };
    expect(authData.quota.tier).toBe('free');
    expect(authData.quota.quotaLimit).toBe(20);

    // 2. Forged Midtrans webhook MUST fail with 401
    const orderId = `SPIDR-${authData.user.id}-1700000000000`;
    const forgedRes = await app.request(
      '/api/v1/webhook/midtrans',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transaction_id: 'tx_mid_001',
          order_id: orderId,
          status_code: '200',
          gross_amount: '79000.00',
          transaction_status: 'settlement',
          fraud_status: 'accept',
          custom_field1: authData.user.id,
          signature_key: 'deadbeef0000invalid'
        })
      },
      env
    );
    expect(forgedRes.status).toBe(401);

    // 3. Valid Midtrans SHA-512 webhook upgrades account to pro_idr and is idempotent on replay
    const validSig = await sha512Hex(`${orderId}20079000.00${env.MIDTRANS_SERVER_KEY}`);
    const validPayload = {
      transaction_id: 'tx_mid_001',
      order_id: orderId,
      status_code: '200',
      gross_amount: '79000.00',
      transaction_status: 'settlement',
      fraud_status: 'accept',
      custom_field1: authData.user.id,
      signature_key: validSig
    };

    const webhookRes1 = await app.request(
      '/api/v1/webhook/midtrans',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validPayload)
      },
      env
    );
    expect(webhookRes1.status).toBe(200);
    expect(await webhookRes1.json()).toMatchObject({
      ok: true,
      duplicate: false,
      plan: 'pro_idr',
      status: 'active'
    });

    // Replay same webhook -> duplicate: true
    const webhookRes2 = await app.request(
      '/api/v1/webhook/midtrans',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(validPayload)
      },
      env
    );
    expect(webhookRes2.status).toBe(200);
    expect(await webhookRes2.json()).toMatchObject({ ok: true, duplicate: true });

    // 4. Pro user can now invoke gemini-3.1-flash-lite on review reply
    const replyRes = await app.request(
      '/api/v1/reply',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authData.token}`
        },
        body: JSON.stringify({
          platform: 'shopee',
          rating: 1,
          reviewText: 'Barang datang kardusnya penyok dan pengiriman lama!',
          preferProModel: true
        })
      },
      env
    );
    expect(replyRes.status).toBe(200);
    const replySse = await replyRes.text();
    expect(replySse).toContain('"modelUsed":"gemini-3.1-flash-lite"');
    expect(replySse).toContain('event: done');
  });

  it('verifies Dodo Payments Standard Webhooks HMAC-SHA256 signature and rejects tampered webhooks', async () => {
    const app = createApp();
    const env = createTestEnv();

    const authData = await loginViaEmailOtp(app, env, 'etsy.maker@studio.com', 'US');

    const rawBody = JSON.stringify({
      type: 'subscription.active',
      data: {
        subscription_id: 'sub_dodo_999',
        status: 'active',
        metadata: {
          user_id: authData.user.id,
          plan: 'pro_usd'
        }
      }
    });

    const webhookId = 'msg_dodo_001';
    const timestamp = String(Math.floor(Date.now() / 1000));

    // Invalid signature -> 401
    const badRes = await app.request(
      '/api/v1/webhook/dodo',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'webhook-id': webhookId,
          'webhook-timestamp': timestamp,
          'webhook-signature': 'v1,invalidbase64signature=='
        },
        body: rawBody
      },
      env
    );
    expect(badRes.status).toBe(401);

    // Valid signature -> 200 & upgrades to pro_usd
    const validSigB64 = await hmacSha256Base64(
      env.DODO_WEBHOOK_SECRET,
      `${webhookId}.${timestamp}.${rawBody}`
    );
    const goodRes = await app.request(
      '/api/v1/webhook/dodo',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'webhook-id': webhookId,
          'webhook-timestamp': timestamp,
          'webhook-signature': `v1,${validSigB64}`
        },
        body: rawBody
      },
      env
    );
    expect(goodRes.status).toBe(200);
    expect(await goodRes.json()).toMatchObject({
      ok: true,
      duplicate: false,
      plan: 'pro_usd',
      status: 'active'
    });

    const quotaRes = await app.request(
      '/api/v1/quota',
      { headers: { Authorization: `Bearer ${authData.token}` } },
      env
    );
    const quota = (await quotaRes.json()) as { tier: string; supportsProModel: boolean };
    expect(quota.tier).toBe('pro_usd');
    expect(quota.supportsProModel).toBe(true);
  });

  it('enforces Pro Brand Voice (403 for free users, PUT + GET roundtrip for Pro users)', async () => {
    const app = createApp();
    const env = createTestEnv();

    // 1. Free logged-in user receives 403 on GET & PUT /api/v1/quota/brand-profile
    const authData = await loginViaEmailOtp(app, env, 'brand.seller@shop.co.id', 'ID');

    const freeGetRes = await app.request(
      '/api/v1/quota/brand-profile',
      { headers: { Authorization: `Bearer ${authData.token}` } },
      env
    );
    expect(freeGetRes.status).toBe(403);
    expect(await freeGetRes.json()).toMatchObject({ code: 'PRO_REQUIRED' });

    const freePutRes = await app.request(
      '/api/v1/quota/brand-profile',
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authData.token}`
        },
        body: JSON.stringify({
          shopName: 'Kriya Nusantara',
          tonePreference: 'empathetic',
          returnPolicySummary: 'Garansi tukar baru 7 hari tanpa ribet.',
          customInstructions: 'Selalu sapa pembeli dengan Kak.'
        })
      },
      env
    );
    expect(freePutRes.status).toBe(403);

    // 2. Upgrade user to pro_idr via verified Midtrans webhook
    const orderId = `SPIDR-${authData.user.id}-1700000000123`;
    const validSig = await sha512Hex(`${orderId}20079000.00${env.MIDTRANS_SERVER_KEY}`);
    const webhookRes = await app.request(
      '/api/v1/webhook/midtrans',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transaction_id: 'tx_mid_brand_001',
          order_id: orderId,
          status_code: '200',
          gross_amount: '79000.00',
          transaction_status: 'settlement',
          fraud_status: 'accept',
          custom_field1: authData.user.id,
          signature_key: validSig
        })
      },
      env
    );
    expect(webhookRes.status).toBe(200);

    // 3. Pro user saves and retrieves Brand Voice profile
    const proPutRes = await app.request(
      '/api/v1/quota/brand-profile',
      {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authData.token}`
        },
        body: JSON.stringify({
          shopName: 'Kriya Nusantara',
          tonePreference: 'empathetic',
          returnPolicySummary: 'Garansi tukar baru 7 hari tanpa ribet.',
          customInstructions: 'Selalu sapa pembeli dengan Kak.'
        })
      },
      env
    );
    expect(proPutRes.status).toBe(200);
    expect(await proPutRes.json()).toEqual({
      ok: true,
      profile: {
        shopName: 'Kriya Nusantara',
        tonePreference: 'empathetic',
        returnPolicySummary: 'Garansi tukar baru 7 hari tanpa ribet.',
        customInstructions: 'Selalu sapa pembeli dengan Kak.'
      }
    });

    const proGetRes = await app.request(
      '/api/v1/quota/brand-profile',
      { headers: { Authorization: `Bearer ${authData.token}` } },
      env
    );
    expect(proGetRes.status).toBe(200);
    expect(await proGetRes.json()).toEqual({
      profile: {
        shopName: 'Kriya Nusantara',
        tonePreference: 'empathetic',
        returnPolicySummary: 'Garansi tukar baru 7 hari tanpa ribet.',
        customInstructions: 'Selalu sapa pembeli dengan Kak.'
      }
    });
  });

  it('supports 1-click subscription cancel (status: canceled while retaining Pro access until cycleResetAt, then auto-downgrading to free)', async () => {
    const app = createApp();
    const env = createTestEnv();

    const authData = await loginViaEmailOtp(app, env, 'cancel.pro@tokoku.id', 'ID');

    // Upgrade to pro_idr
    const orderId = `SPIDR-${authData.user.id}-1700000000999`;
    const validSig = await sha512Hex(`${orderId}20079000.00${env.MIDTRANS_SERVER_KEY}`);
    await app.request(
      '/api/v1/webhook/midtrans',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          transaction_id: 'tx_mid_cancel_001',
          order_id: orderId,
          status_code: '200',
          gross_amount: '79000.00',
          transaction_status: 'settlement',
          fraud_status: 'accept',
          custom_field1: authData.user.id,
          signature_key: validSig
        })
      },
      env
    );

    // 1-click cancel with empty {} body
    const cancelRes = await app.request(
      '/api/v1/checkout/cancel',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${authData.token}`
        },
        body: JSON.stringify({})
      },
      env
    );
    expect(cancelRes.status).toBe(200);
    const cancelData = (await cancelRes.json()) as {
      ok: boolean;
      status: string;
      accessValidUntil: string | null;
      message: string;
    };
    expect(cancelData.ok).toBe(true);
    expect(cancelData.status).toBe('canceled');
    expect(cancelData.accessValidUntil).toBeTruthy();
    expect(cancelData.message).toContain('Langganan berhasil dibatalkan dalam 1 klik');

    // Verify Pro access remains active while cycleResetAt is in the future
    const activeCanceledQuotaRes = await app.request(
      '/api/v1/quota',
      { headers: { Authorization: `Bearer ${authData.token}` } },
      env
    );
    expect(activeCanceledQuotaRes.status).toBe(200);
    const activeCanceledQuota = (await activeCanceledQuotaRes.json()) as {
      tier: string;
      status: string;
      quotaLimit: number;
      supportsProModel: boolean;
      supportsBrandVoice: boolean;
      cycleResetAt: string;
    };
    expect(activeCanceledQuota.status).toBe('canceled');
    expect(activeCanceledQuota.tier).toBe('pro_idr');
    expect(activeCanceledQuota.quotaLimit).toBe(500);
    expect(activeCanceledQuota.supportsProModel).toBe(true);
    expect(activeCanceledQuota.supportsBrandVoice).toBe(true);
    expect(activeCanceledQuota.cycleResetAt).toBe(cancelData.accessValidUntil);

    // Simulate cycle_reset_at passing -> auto-transitions back to free (20/month)
    await env.DB.prepare(`UPDATE entitlements SET cycle_reset_at = ?1 WHERE user_id = ?2`)
      .bind('2020-01-01T00:00:00.000Z', authData.user.id)
      .run();

    const expiredQuotaRes = await app.request(
      '/api/v1/quota',
      { headers: { Authorization: `Bearer ${authData.token}` } },
      env
    );
    expect(expiredQuotaRes.status).toBe(200);
    const expiredQuota = (await expiredQuotaRes.json()) as {
      tier: string;
      status: string;
      quotaLimit: number;
      supportsProModel: boolean;
      supportsBrandVoice: boolean;
    };
    expect(expiredQuota.tier).toBe('free');
    expect(expiredQuota.status).toBe('active');
    expect(expiredQuota.quotaLimit).toBe(20);
    expect(expiredQuota.supportsProModel).toBe(false);
    expect(expiredQuota.supportsBrandVoice).toBe(false);
  });

  it('accepts 1-click seller feedback from anonymous trial users and persists sanitized rows in feedback_submissions', async () => {
    const app = createApp();
    const env = createTestEnv();

    const feedbackRes = await app.request(
      '/api/v1/feedback',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Device-Id': 'device_feedback_anon_987654'
        },
        body: JSON.stringify({
          category: 'feature_request',
          message: '<b>Tolong</b> tambahkan template balasan untuk komplain kurir! <script>alert(1)</script>',
          platformContext: 'shopee-reviews'
        })
      },
      env
    );
    expect(feedbackRes.status).toBe(201);
    const feedbackBody = (await feedbackRes.json()) as { ok: boolean; id: string };
    expect(feedbackBody.ok).toBe(true);
    expect(feedbackBody.id).toMatch(/^fbk_/);

    const savedRow = await env.DB.prepare(
      `SELECT id, user_id, device_hash, category, message, platform_context
       FROM feedback_submissions WHERE id = ?1`
    )
      .bind(feedbackBody.id)
      .first<{
        id: string;
        user_id: string | null;
        device_hash: string | null;
        category: string;
        message: string;
        platform_context: string | null;
      }>();

    expect(savedRow).not.toBeNull();
    expect(savedRow?.user_id).toBeNull();
    expect(savedRow?.device_hash).toBeTruthy();
    expect(savedRow?.category).toBe('feature_request');
    expect(savedRow?.message).toBe('Tolong tambahkan template balasan untuk komplain kurir!');
    expect(savedRow?.platform_context).toBe('shopee-reviews');
  });

  it('serves Blueprint Week 2 shorthand route aliases (/api/quota, /api/optimize)', async () => {
    const app = createApp();
    const env = createTestEnv();
    const headers = {
      'Content-Type': 'application/json',
      'X-Device-Id': 'device_week2_alias_123456'
    };

    const quotaRes = await app.request('/api/quota', { headers }, env);
    expect(quotaRes.status).toBe(200);
    const quotaBefore = (await quotaRes.json()) as { quotaRemaining: number };
    expect(quotaBefore.quotaRemaining).toBe(5);

    const optimizeRes = await app.request(
      '/api/optimize',
      {
        method: 'POST',
        headers,
        body: JSON.stringify({
          platform: 'shopee',
          title: 'Tas Selempang Kulit Pria Waterproof'
        })
      },
      env
    );
    expect(optimizeRes.status).toBe(200);
    expect(optimizeRes.headers.get('content-type')).toContain('text/event-stream');
    const sseText = await optimizeRes.text();
    expect(sseText).toContain('event: done');

    const quotaAfterRes = await app.request('/api/quota', { headers }, env);
    expect(quotaAfterRes.status).toBe(200);
    const quotaAfter = (await quotaAfterRes.json()) as { quotaRemaining: number };
    expect(quotaAfter.quotaRemaining).toBe(4);
  });

  it('recovers from mid-stream Gemini 503 UNAVAILABLE by falling back cleanly without JSON syntax crash', async () => {
    const encoder = new TextEncoder();
    const originalFetch = globalThis.fetch;

    const firstStreamSse = [
      'data: {"candidates":[{"content":{"parts":[{"text":"{\\n  \\"titles\\": [{\\"angle\\":\\"Partial"}]}}]}\n\n',
      'data: {"error":{"code":503,"message":"This model is currently experiencing high demand.","status":"UNAVAILABLE"}}\n\n'
    ].join('');

    const validResult = {
      titles: [
        { angle: 'A', title: 'Batok Depan Supra X 125 Original Look Presisi' },
        { angle: 'B', title: 'Cover Lampu Depan Supra X 125 ABS Tebal' },
        { angle: 'C', title: 'Batok Kepala Depan Motor Supra X 125 Hitam' }
      ],
      tags: Array.from({ length: 13 }, (_, i) => `supra tag ${i + 1}`),
      description: {
        hook: 'Batok depan presisi untuk motor Supra X 125.',
        bullets: ['Bahan ABS tebal', 'Pemasangan presisi', 'Warna tahan lama', 'Packing aman'],
        closingNote: 'Silakan order sekarang.'
      }
    };
    const secondStreamSse = `data: ${JSON.stringify({
      candidates: [{ finishReason: 'STOP', content: { parts: [{ text: JSON.stringify(validResult) }] } }],
      usageMetadata: { promptTokenCount: 40, candidatesTokenCount: 120 }
    })}\n\n`;

    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(encoder.encode(firstStreamSse));
              controller.close();
            }
          }),
          { status: 200, headers: { 'Content-Type': 'text/event-stream' } }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(encoder.encode(secondStreamSse));
              controller.close();
            }
          }),
          { status: 200, headers: { 'Content-Type': 'text/event-stream' } }
        )
      );

    globalThis.fetch = fetchMock;
    try {
      const execResult = await streamGeminiJson({
        apiKey: 'real-test-key',
        environment: 'production',
        model: 'gemini-3.5-flash-lite',
        actionType: 'seo_optimize',
        systemInstruction: 'sys',
        userPrompt: 'usr',
        callbacks: { onDelta: async () => undefined }
      });

      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(execResult.modelUsed).toBe('gemini-3.1-flash-lite');
      expect(JSON.parse(execResult.rawJsonText)).toMatchObject({
        titles: expect.any(Array)
      });
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it('allows Cloudflare Pages *.pages.dev origins in CORS and enforces explicit global languages & anti-hallucination prompts', async () => {
    const app = createApp();
    const env = createTestEnv();

    const corsRes = await app.request(
      '/api/v1/quota',
      {
        headers: {
          Origin: 'https://sellpilot-ai.pages.dev',
          'X-Device-Id': 'device_cors_pages_test_123'
        }
      },
      env
    );
    expect(corsRes.status).toBe(200);
    expect(corsRes.headers.get('access-control-allow-origin')).toBe('https://sellpilot-ai.pages.dev');

    const { systemInstruction } = buildSeoPrompts(
      {
        platform: 'shopee',
        title: 'Minimalist Leather Card Holder',
        description: 'Slim leather wallet for daily cards',
        tags: ['leather wallet'],
        language: 'en',
        preferProModel: false
      },
      null
    );
    expect(systemInstruction).toContain('Output Language: Natural English');
    expect(systemInstruction).toContain('ANTI-HALLUCINATION');

    const autoIndoEtsy = buildSeoPrompts(
      {
        platform: 'etsy',
        title: 'Batok Depan untuk Motor Supra',
        description: 'Batok depan motor bahan plastik presisi',
        tags: ['motor'],
        language: 'auto',
        preferProModel: false
      },
      null
    );
    expect(autoIndoEtsy.systemInstruction).toContain('Output Language: Natural Indonesian');
  });

  it('rejects wrong Email OTP codes with HTTP 401 and syncs Dodo cancel_at_next_billing_date on 1-click cancel', async () => {
    const app = createApp();
    const env = createTestEnv();

    const reqRes = await app.request(
      '/api/v1/auth/email/request-code',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'otp.guard@studio.com' })
      },
      env
    );
    expect(reqRes.status).toBe(200);

    const wrongRes = await app.request(
      '/api/v1/auth/email',
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'otp.guard@studio.com',
          verificationCode: '000000',
          countryCode: 'US'
        })
      },
      env
    );
    expect(wrongRes.status).toBe(401);

    // Upgrade via Dodo webhook then verify 1-click cancel calls Dodo PATCH cancel_at_next_billing_date
    const auth = await loginViaEmailOtp(app, env, 'dodo.cancel@studio.com', 'US');
    const rawWebhook = JSON.stringify({
      type: 'subscription.active',
      data: {
        subscription_id: 'sub_dodo_live_sync_1',
        status: 'active',
        metadata: { user_id: auth.user.id, plan: 'pro_usd' }
      }
    });
    const ts = String(Math.floor(Date.now() / 1000));
    const sig = await hmacSha256Base64(env.DODO_WEBHOOK_SECRET, `msg_sync_1.${ts}.${rawWebhook}`);
    await app.request(
      '/api/v1/webhook/dodo',
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'webhook-id': 'msg_sync_1',
          'webhook-timestamp': ts,
          'webhook-signature': `v1,${sig}`
        },
        body: rawWebhook
      },
      env
    );

    const originalFetch = globalThis.fetch;
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    globalThis.fetch = fetchMock;
    try {
      const prodLikeEnv: WorkerBindings = {
        ...env,
        ENVIRONMENT: 'production',
        DODO_API_KEY: 'dodo_live_secret_key'
      };
      const cancelRes = await app.request(
        '/api/v1/checkout/cancel',
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${auth.token}`
          },
          body: JSON.stringify({})
        },
        prodLikeEnv
      );
      expect(cancelRes.status).toBe(200);
      const cancelBody = (await cancelRes.json()) as { ok: boolean; providerSynced?: boolean };
      expect(cancelBody.ok).toBe(true);
      expect(cancelBody.providerSynced).toBe(true);
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [calledUrl, calledInit] = fetchMock.mock.calls[0] ?? [];
      expect(String(calledUrl)).toContain('/subscriptions/sub_dodo_live_sync_1');
      expect(calledInit?.method).toBe('PATCH');
      expect(String(calledInit?.body)).toContain('cancel_at_next_billing_date');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });
});
