import type {
  AuthSuccessResponse,
  BrandProfile,
  CancelSubscriptionResponse,
  CheckoutSessionResponse,
  EmailOtpSendResponse,
  FeedbackSubmissionRequest,
  QuotaSnapshot,
  ReviewReplyRequest,
  ReviewReplyResult,
  SeoOptimizeRequest,
  SeoOptimizeResult
} from '@sellpilot/shared';

export class ApiHttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly quota?: QuotaSnapshot
  ) {
    super(message);
    this.name = 'ApiHttpError';
  }
}

export interface ApiAuthHeadersInput {
  apiBaseUrl: string;
  deviceId: string;
  authToken: string | null;
}

function buildHeaders(ctx: ApiAuthHeadersInput): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Device-Id': ctx.deviceId
  };
  if (ctx.authToken) {
    headers.Authorization = `Bearer ${ctx.authToken}`;
  }
  return headers;
}

export async function fetchQuotaSnapshot(ctx: ApiAuthHeadersInput): Promise<QuotaSnapshot> {
  const res = await fetch(`${ctx.apiBaseUrl}/api/v1/quota`, {
    method: 'GET',
    headers: buildHeaders(ctx)
  });
  if (!res.ok) {
    const body = (await res.json().catch(() => ({}))) as { code?: string; message?: string };
    throw new ApiHttpError(
      res.status,
      body.code ?? 'QUOTA_ERROR',
      body.message ?? 'Failed to fetch quota.'
    );
  }
  return (await res.json()) as QuotaSnapshot;
}

export async function fetchBrandProfile(
  ctx: ApiAuthHeadersInput
): Promise<{ profile: BrandProfile }> {
  const res = await fetch(`${ctx.apiBaseUrl}/api/v1/quota/brand-profile`, {
    method: 'GET',
    headers: buildHeaders(ctx)
  });
  const body = (await res.json().catch(() => ({}))) as {
    profile?: BrandProfile;
    code?: string;
    message?: string;
  };
  if (!res.ok || !body.profile) {
    throw new ApiHttpError(
      res.status,
      body.code ?? 'BRAND_PROFILE_ERROR',
      body.message ?? 'Failed to load Brand Voice profile.'
    );
  }
  return { profile: body.profile };
}

export async function saveBrandProfile(
  ctx: ApiAuthHeadersInput,
  profile: BrandProfile
): Promise<{ ok: boolean; profile: BrandProfile }> {
  const res = await fetch(`${ctx.apiBaseUrl}/api/v1/quota/brand-profile`, {
    method: 'PUT',
    headers: buildHeaders(ctx),
    body: JSON.stringify(profile)
  });
  const body = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    profile?: BrandProfile;
    code?: string;
    message?: string;
  };
  if (!res.ok || !body.profile) {
    throw new ApiHttpError(
      res.status,
      body.code ?? 'BRAND_PROFILE_SAVE_ERROR',
      body.message ?? 'Failed to save Brand Voice profile.'
    );
  }
  return { ok: Boolean(body.ok), profile: body.profile };
}

export async function requestEmailOtpCode(
  ctx: ApiAuthHeadersInput,
  email: string
): Promise<EmailOtpSendResponse> {
  const res = await fetch(`${ctx.apiBaseUrl}/api/v1/auth/email/request-code`, {
    method: 'POST',
    headers: buildHeaders(ctx),
    body: JSON.stringify({ email })
  });
  const body = (await res.json().catch(() => ({}))) as EmailOtpSendResponse & {
    code?: string;
    message?: string;
  };
  if (!res.ok) {
    throw new ApiHttpError(
      res.status,
      body.code ?? 'OTP_REQUEST_ERROR',
      body.message ?? 'Could not send verification code.'
    );
  }
  return body;
}

export async function loginWithEmailQuick(
  ctx: ApiAuthHeadersInput,
  email: string,
  verificationCode: string,
  countryCode: 'ID' | 'US'
): Promise<AuthSuccessResponse> {
  const res = await fetch(`${ctx.apiBaseUrl}/api/v1/auth/email`, {
    method: 'POST',
    headers: buildHeaders(ctx),
    body: JSON.stringify({ email, verificationCode, countryCode })
  });
  const body = (await res.json().catch(() => ({}))) as AuthSuccessResponse & {
    code?: string;
    message?: string;
  };
  if (!res.ok) {
    throw new ApiHttpError(res.status, body.code ?? 'AUTH_ERROR', body.message ?? 'Sign-in failed.');
  }
  return body;
}

export async function loginWithGoogleToken(
  ctx: ApiAuthHeadersInput,
  idToken: string,
  countryCode: 'ID' | 'US'
): Promise<AuthSuccessResponse> {
  const res = await fetch(`${ctx.apiBaseUrl}/api/v1/auth/google`, {
    method: 'POST',
    headers: buildHeaders(ctx),
    body: JSON.stringify({ idToken, countryCode })
  });
  const body = (await res.json().catch(() => ({}))) as AuthSuccessResponse & {
    code?: string;
    message?: string;
  };
  if (!res.ok) {
    throw new ApiHttpError(
      res.status,
      body.code ?? 'AUTH_ERROR',
      body.message ?? 'Google sign-in failed.'
    );
  }
  return body;
}

export async function createMidtransCheckout(
  ctx: ApiAuthHeadersInput
): Promise<CheckoutSessionResponse> {
  const res = await fetch(`${ctx.apiBaseUrl}/api/v1/checkout/midtrans`, {
    method: 'POST',
    headers: buildHeaders(ctx),
    body: JSON.stringify({ plan: 'pro_idr' })
  });
  const body = (await res.json().catch(() => ({}))) as CheckoutSessionResponse & {
    code?: string;
    message?: string;
  };
  if (!res.ok) {
    throw new ApiHttpError(
      res.status,
      body.code ?? 'CHECKOUT_ERROR',
      body.message ?? 'Midtrans checkout failed.'
    );
  }
  return body;
}

export async function createDodoCheckout(
  ctx: ApiAuthHeadersInput,
  plan: 'pro_usd' | 'shop_usd'
): Promise<CheckoutSessionResponse> {
  const res = await fetch(`${ctx.apiBaseUrl}/api/v1/checkout/dodo`, {
    method: 'POST',
    headers: buildHeaders(ctx),
    body: JSON.stringify({ plan })
  });
  const body = (await res.json().catch(() => ({}))) as CheckoutSessionResponse & {
    code?: string;
    message?: string;
  };
  if (!res.ok) {
    throw new ApiHttpError(
      res.status,
      body.code ?? 'CHECKOUT_ERROR',
      body.message ?? 'Dodo checkout failed.'
    );
  }
  return body;
}

export async function cancelProSubscription(
  ctx: ApiAuthHeadersInput,
  reason?: string
): Promise<CancelSubscriptionResponse> {
  const trimmedReason = reason?.trim();
  const res = await fetch(`${ctx.apiBaseUrl}/api/v1/checkout/cancel`, {
    method: 'POST',
    headers: buildHeaders(ctx),
    body: JSON.stringify(trimmedReason ? { reason: trimmedReason } : {})
  });
  const body = (await res.json().catch(() => ({}))) as CancelSubscriptionResponse & {
    code?: string;
    message?: string;
  };
  if (!res.ok) {
    throw new ApiHttpError(
      res.status,
      body.code ?? 'CANCEL_SUBSCRIPTION_ERROR',
      body.message ?? 'Unable to cancel subscription right now.'
    );
  }
  return body;
}

export async function submitSellerFeedback(
  ctx: ApiAuthHeadersInput,
  payload: FeedbackSubmissionRequest
): Promise<{ ok: boolean; id: string }> {
  const res = await fetch(`${ctx.apiBaseUrl}/api/v1/feedback`, {
    method: 'POST',
    headers: buildHeaders(ctx),
    body: JSON.stringify(payload)
  });
  const body = (await res.json().catch(() => ({}))) as {
    ok?: boolean;
    id?: string;
    code?: string;
    message?: string;
  };
  if (!res.ok) {
    throw new ApiHttpError(
      res.status,
      body.code ?? 'FEEDBACK_ERROR',
      body.message ?? 'Unable to send feedback right now.'
    );
  }
  return {
    ok: Boolean(body.ok ?? true),
    id: body.id ?? ''
  };
}

interface SseStreamCallbacks<TDone> {
  onMeta?: (modelUsed: string) => void;
  onChunk?: (delta: string, totalChars: number) => void;
  onDone: (payload: TDone) => void;
}

async function consumeSseEndpoint<TDone>(
  url: string,
  headers: Record<string, string>,
  body: unknown,
  callbacks: SseStreamCallbacks<TDone>
): Promise<void> {
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const errJson = (await res.json().catch(() => ({}))) as {
      code?: string;
      message?: string;
      quota?: QuotaSnapshot;
    };
    throw new ApiHttpError(
      res.status,
      errJson.code ?? 'API_ERROR',
      errJson.message ?? `Request failed (${res.status})`,
      errJson.quota
    );
  }

  if (!res.body) {
    throw new Error('Streaming body unavailable.');
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let currentEvent = 'message';
  let totalStreamedChars = 0;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    const lines = buffer.split(/\r?\n/);
    buffer = lines.pop() ?? '';

    for (const line of lines) {
      if (line.startsWith('event:')) {
        currentEvent = line.slice('event:'.length).trim();
      } else if (line.startsWith('data:')) {
        const rawData = line.slice('data:'.length).trim();
        if (!rawData) continue;

        if (currentEvent === 'meta') {
          const parsed = JSON.parse(rawData) as { modelUsed: string };
          callbacks.onMeta?.(parsed.modelUsed);
        } else if (currentEvent === 'chunk') {
          const parsed = JSON.parse(rawData) as { delta: string };
          totalStreamedChars += parsed.delta.length;
          callbacks.onChunk?.(parsed.delta, totalStreamedChars);
        } else if (currentEvent === 'done') {
          const parsed = JSON.parse(rawData) as TDone;
          callbacks.onDone(parsed);
        } else if (currentEvent === 'error') {
          const parsed = JSON.parse(rawData) as { code: string; message: string };
          throw new ApiHttpError(502, parsed.code, parsed.message);
        }
      }
    }
  }
}

export async function streamSeoOptimization(
  ctx: ApiAuthHeadersInput,
  payload: SeoOptimizeRequest,
  callbacks: SseStreamCallbacks<{
    result: SeoOptimizeResult;
    quota: QuotaSnapshot;
    modelUsed: string;
  }>
): Promise<void> {
  await consumeSseEndpoint(`${ctx.apiBaseUrl}/api/v1/optimize`, buildHeaders(ctx), payload, callbacks);
}

export async function streamReviewReply(
  ctx: ApiAuthHeadersInput,
  payload: ReviewReplyRequest,
  callbacks: SseStreamCallbacks<{
    result: ReviewReplyResult;
    quota: QuotaSnapshot;
    modelUsed: string;
  }>
): Promise<void> {
  await consumeSseEndpoint(`${ctx.apiBaseUrl}/api/v1/reply`, buildHeaders(ctx), payload, callbacks);
}
