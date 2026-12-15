import { Hono } from 'hono';
import {
  EmailOtpRequestSchema,
  EmailQuickLoginRequestSchema,
  GoogleAuthRequestSchema,
  type EmailOtpSendResponse
} from '@sellpilot/shared';
import type { HonoVariables, WorkerBindings } from '../types.js';
import { sha256Hex, signJwt } from '../utils/crypto.js';
import {
  ensureUserAndEntitlement,
  getOrRefreshUserQuota,
  storeEmailOtpChallenge,
  verifyEmailOtpChallenge
} from '../services/quota-db.js';
import { aiRateLimitMiddleware } from '../middleware/rate-limit.js';

export const authRouter = new Hono<{
  Bindings: WorkerBindings;
  Variables: HonoVariables;
}>();

interface GoogleTokenInfoResponse {
  email?: string;
  email_verified?: string | boolean;
}

function generateSixDigitOtp(): string {
  const bytes = new Uint32Array(1);
  crypto.getRandomValues(bytes);
  const code = 100000 + ((bytes[0] ?? 0) % 900000);
  return String(code);
}

authRouter.post('/google', async (c) => {
  const rawBody = await c.req.json().catch(() => null);
  const parsed = GoogleAuthRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json({ code: 'VALIDATION_ERROR', message: 'Invalid Google ID token payload.' }, 400);
  }

  if (!c.env.JWT_SECRET) {
    return c.json({ code: 'CONFIG_ERROR', message: 'JWT_SECRET is not configured.' }, 500);
  }

  let verifiedEmail: string | null = null;

  // Allow deterministic local testing when ENVIRONMENT === 'development' and token uses dev_google_ prefix
  if (c.env.ENVIRONMENT === 'development' && parsed.data.idToken.startsWith('dev_google_')) {
    const candidateEmail = parsed.data.idToken.slice('dev_google_'.length).trim().toLowerCase();
    if (candidateEmail.includes('@')) {
      verifiedEmail = candidateEmail;
    }
  } else {
    const verifyRes = await fetch(
      `https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(parsed.data.idToken)}`
    );
    if (verifyRes.ok) {
      const info = (await verifyRes.json()) as GoogleTokenInfoResponse;
      const isVerified = info.email_verified === true || info.email_verified === 'true';
      if (info.email && isVerified) {
        verifiedEmail = info.email.trim().toLowerCase();
      }
    }
  }

  if (!verifiedEmail) {
    return c.json({ code: 'INVALID_GOOGLE_TOKEN', message: 'Google authentication failed.' }, 401);
  }

  const user = await ensureUserAndEntitlement(
    c.env.DB,
    verifiedEmail,
    'google',
    parsed.data.countryCode
  );
  const quotaInfo = await getOrRefreshUserQuota(c.env.DB, user.id, user.email);
  const token = await signJwt({ sub: user.id, email: user.email }, c.env.JWT_SECRET);

  return c.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      countryCode: user.country_code
    },
    quota: quotaInfo.snapshot
  });
});

/**
 * Step 1 of Email OTP login: issues a 6-digit verification code stored hashed in D1.
 * Sends email via Resend when RESEND_API_KEY is configured; otherwise in development mode
 * returns devPreviewCode so local testing works without an external SMTP account.
 */
authRouter.post('/email/request-code', aiRateLimitMiddleware, async (c) => {
  const rawBody = await c.req.json().catch(() => null);
  const parsed = EmailOtpRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json({ code: 'VALIDATION_ERROR', message: 'Alamat email tidak valid.' }, 400);
  }

  if (!c.env.JWT_SECRET) {
    return c.json({ code: 'CONFIG_ERROR', message: 'JWT_SECRET is not configured.' }, 500);
  }

  const code = generateSixDigitOtp();
  const codeHash = await sha256Hex(`${parsed.data.email}:${code}:${c.env.JWT_SECRET}`);
  const expiresInSeconds = 600;
  const expiresAtIso = new Date(Date.now() + expiresInSeconds * 1000).toISOString();

  await storeEmailOtpChallenge(c.env.DB, parsed.data.email, codeHash, expiresAtIso);

  if (c.env.RESEND_API_KEY) {
    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${c.env.RESEND_API_KEY}`
      },
      body: JSON.stringify({
        from: c.env.RESEND_FROM_EMAIL || 'SellPilot AI <login@sellpilot.ai>',
        to: [parsed.data.email],
        subject: `SellPilot AI verification code: ${code}`,
        text: `Your SellPilot AI login code is ${code}. It expires in 10 minutes.`
      })
    });
    if (!resendRes.ok) {
      return c.json(
        { code: 'EMAIL_DELIVERY_ERROR', message: 'Gagal mengirim kode OTP ke email Anda.' },
        502
      );
    }

    const res: EmailOtpSendResponse = {
      ok: true,
      delivery: 'email',
      expiresInSeconds
    };
    return c.json(res);
  }

  if (c.env.ENVIRONMENT !== 'development') {
    return c.json(
      {
        code: 'EMAIL_PROVIDER_NOT_CONFIGURED',
        message: 'Email OTP provider is not configured in production.'
      },
      503
    );
  }

  const devRes: EmailOtpSendResponse = {
    ok: true,
    delivery: 'dev_preview',
    expiresInSeconds,
    devPreviewCode: code
  };
  return c.json(devRes);
});

/**
 * Step 2 of Email OTP login: verifies the 6-digit code against D1 and issues a signed JWT.
 */
authRouter.post('/email', aiRateLimitMiddleware, async (c) => {
  const rawBody = await c.req.json().catch(() => null);
  const parsed = EmailQuickLoginRequestSchema.safeParse(rawBody);
  if (!parsed.success) {
    return c.json(
      {
        code: 'VALIDATION_ERROR',
        message: parsed.error.issues[0]?.message ?? 'Email atau kode 6 digit tidak valid.'
      },
      400
    );
  }

  if (!c.env.JWT_SECRET) {
    return c.json({ code: 'CONFIG_ERROR', message: 'JWT_SECRET is not configured.' }, 500);
  }

  const codeHash = await sha256Hex(
    `${parsed.data.email}:${parsed.data.verificationCode}:${c.env.JWT_SECRET}`
  );
  const check = await verifyEmailOtpChallenge(c.env.DB, parsed.data.email, codeHash);

  if (check !== 'ok') {
    const message =
      check === 'locked'
        ? 'Terlalu banyak percobaan kode salah. Minta kode baru.'
        : check === 'expired'
          ? 'Kode OTP sudah kedaluwarsa. Minta kode baru.'
          : 'Kode OTP salah atau belum diminta.';
    return c.json({ code: 'INVALID_OTP', message }, 401);
  }

  const user = await ensureUserAndEntitlement(
    c.env.DB,
    parsed.data.email,
    'email',
    parsed.data.countryCode
  );
  const quotaInfo = await getOrRefreshUserQuota(c.env.DB, user.id, user.email);
  const token = await signJwt({ sub: user.id, email: user.email }, c.env.JWT_SECRET);

  return c.json({
    token,
    user: {
      id: user.id,
      email: user.email,
      countryCode: user.country_code
    },
    quota: quotaInfo.snapshot
  });
});
