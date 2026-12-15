import {
  type AuthSuccessResponse,
  type BrandProfile,
  type CancelSubscriptionRequest,
  type CancelSubscriptionResponse,
  type CheckoutSessionResponse,
  type DodoCheckoutRequest,
  type EmailOtpRequest,
  type EmailOtpSendResponse,
  type EmailQuickLoginRequest,
  type MidtransCheckoutRequest,
  type QuotaSnapshot,
  type ReviewReplyRequest,
  type SeoOptimizeRequest,
  type StreamChunkEvent,
  type StreamErrorEvent,
  type StreamMetaEvent,
  type StreamReplyDoneEvent,
  type StreamSeoDoneEvent
} from '@sellpilot/shared';

export const STORAGE_KEYS = {
  API_BASE_URL: 'sellpilot_web_api_base_url',
  DEVICE_ID: 'sellpilot_web_device_id',
  AUTH_TOKEN: 'sellpilot_web_auth_token'
} as const;

const ENV_DEFAULT_API_BASE_URL =
  (import.meta.env.VITE_API_BASE_URL as string | undefined)?.trim() || 'http://127.0.0.1:8787';

function normalizeBaseUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return ENV_DEFAULT_API_BASE_URL;
  return trimmed.endsWith('/') ? trimmed.slice(0, -1) : trimmed;
}

export function getDefaultApiBaseUrl(): string {
  return normalizeBaseUrl(ENV_DEFAULT_API_BASE_URL);
}

export function getApiBaseUrl(): string {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEYS.API_BASE_URL);
    if (stored && stored.trim()) {
      return normalizeBaseUrl(stored);
    }
  } catch {
    // Ignore storage access errors in restricted browsing modes
  }
  return getDefaultApiBaseUrl();
}

export function setApiBaseUrl(nextUrl: string): string {
  const normalized = normalizeBaseUrl(nextUrl);
  try {
    window.localStorage.setItem(STORAGE_KEYS.API_BASE_URL, normalized);
  } catch {
    // Ignore storage errors
  }
  return normalized;
}

function generateRandomDeviceId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `spw_${crypto.randomUUID().replace(/-/g, '')}`;
  }
  const randomPart = Math.random().toString(36).slice(2, 14);
  const timePart = Date.now().toString(36);
  return `spw_${timePart}_${randomPart}`;
}

export function getOrCreateWebDeviceId(): string {
  try {
    const existing = window.localStorage.getItem(STORAGE_KEYS.DEVICE_ID)?.trim();
    if (existing && existing.length >= 12 && existing.length <= 120) {
      return existing;
    }
    const created = generateRandomDeviceId();
    window.localStorage.setItem(STORAGE_KEYS.DEVICE_ID, created);
    return created;
  } catch {
    return generateRandomDeviceId();
  }
}

export function getWebAuthToken(): string | null {
  try {
    const token = window.localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN)?.trim();
    return token ? token : null;
  } catch {
    return null;
  }
}

export function setWebAuthToken(token: string | null): void {
  try {
    if (token && token.trim()) {
      window.localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, token.trim());
    } else {
      window.localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
    }
  } catch {
    // Ignore storage errors
  }
}

export class WebApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly isNetworkError: boolean;
  readonly quota?: QuotaSnapshot;

  constructor(options: {
    message: string;
    code: string;
    status?: number;
    isNetworkError?: boolean;
    quota?: QuotaSnapshot;
  }) {
    super(options.message);
    this.name = 'WebApiError';
    this.code = options.code;
    this.status = options.status ?? 0;
    this.isNetworkError = options.isNetworkError ?? false;
    this.quota = options.quota;
  }
}

interface ApiErrorPayload {
  code?: string;
  message?: string;
  quota?: QuotaSnapshot;
}

function buildHeaders(hasJsonBody: boolean): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Device-Id': getOrCreateWebDeviceId()
  };
  const token = getWebAuthToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  if (hasJsonBody) {
    headers['Content-Type'] = 'application/json';
  }
  return headers;
}

function createUnreachableError(baseUrl: string): WebApiError {
  return new WebApiError({
    code: 'API_UNREACHABLE',
    status: 0,
    isNetworkError: true,
    message: `Cannot reach the SellPilot API server at ${baseUrl}. Make sure the Cloudflare Worker API is running (or check your API URL setting) and try again.`
  });
}

async function requestJson<T>(
  path: string,
  options: {
    method?: 'GET' | 'POST' | 'PUT';
    body?: unknown;
  } = {}
): Promise<T> {
  const baseUrl = getApiBaseUrl();
  const method = options.method ?? 'GET';
  const hasBody = options.body !== undefined;

  let response: Response;
  try {
    response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: buildHeaders(hasBody),
      body: hasBody ? JSON.stringify(options.body) : undefined
    });
  } catch {
    throw createUnreachableError(baseUrl);
  }

  const data = (await response.json().catch(() => null)) as (T & ApiErrorPayload) | null;

  if (!response.ok) {
    throw new WebApiError({
      code: data?.code ?? `HTTP_${response.status}`,
      status: response.status,
      message: data?.message ?? `Request failed with status ${response.status}.`,
      quota: data?.quota
    });
  }

  if (data === null) {
    throw new WebApiError({
      code: 'INVALID_JSON',
      status: response.status,
      message: 'Received an empty or non-JSON response from the API server.'
    });
  }

  return data as T;
}

export async function fetchQuotaSnapshot(): Promise<QuotaSnapshot> {
  return requestJson<QuotaSnapshot>('/api/v1/quota');
}

export async function requestEmailOtp(
  payload: EmailOtpRequest
): Promise<EmailOtpSendResponse> {
  return requestJson<EmailOtpSendResponse>('/api/v1/auth/email/request-code', {
    method: 'POST',
    body: payload
  });
}

export async function loginWithEmail(
  payload: EmailQuickLoginRequest
): Promise<AuthSuccessResponse> {
  const res = await requestJson<AuthSuccessResponse>('/api/v1/auth/email', {
    method: 'POST',
    body: payload
  });
  setWebAuthToken(res.token);
  return res;
}

export function signOutWebSession(): void {
  setWebAuthToken(null);
}

export async function createMidtransCheckout(
  payload?: Partial<MidtransCheckoutRequest>
): Promise<CheckoutSessionResponse> {
  const defaultReturnUrl = `${window.location.origin}/dashboard?billing=success`;
  return requestJson<CheckoutSessionResponse>('/api/v1/checkout/midtrans', {
    method: 'POST',
    body: {
      plan: 'pro_idr',
      returnUrl: payload?.returnUrl ?? defaultReturnUrl
    }
  });
}

export async function createDodoCheckout(
  payload: DodoCheckoutRequest
): Promise<CheckoutSessionResponse> {
  const defaultReturnUrl = `${window.location.origin}/dashboard?billing=success`;
  return requestJson<CheckoutSessionResponse>('/api/v1/checkout/dodo', {
    method: 'POST',
    body: {
      plan: payload.plan,
      returnUrl: payload.returnUrl ?? defaultReturnUrl
    }
  });
}

export async function cancelSubscription(
  payload: CancelSubscriptionRequest = {}
): Promise<CancelSubscriptionResponse> {
  return requestJson<CancelSubscriptionResponse>('/api/v1/checkout/cancel', {
    method: 'POST',
    body: payload
  });
}

export async function fetchBrandProfile(): Promise<BrandProfile> {
  const res = await requestJson<{ profile: BrandProfile }>('/api/v1/quota/brand-profile');
  return res.profile;
}

export async function saveBrandProfile(
  profile: BrandProfile
): Promise<{ ok: boolean; profile: BrandProfile }> {
  return requestJson<{ ok: boolean; profile: BrandProfile }>('/api/v1/quota/brand-profile', {
    method: 'PUT',
    body: profile
  });
}

export interface StreamCallbacks<TDone> {
  onMeta?: (meta: StreamMetaEvent) => void;
  onChunk?: (chunk: StreamChunkEvent) => void;
  onDone?: (done: TDone) => void;
}

interface ParsedSseFrame {
  event: string;
  data: string;
}

function parseSseBlock(block: string): ParsedSseFrame | null {
  const lines = block.split(/\r?\n/);
  let eventName = 'message';
  const dataLines: string[] = [];

  for (const line of lines) {
    if (!line || line.startsWith(':')) continue;
    if (line.startsWith('event:')) {
      eventName = line.slice('event:'.length).trim();
    } else if (line.startsWith('data:')) {
      dataLines.push(line.slice('data:'.length).trim());
    }
  }

  if (dataLines.length === 0) return null;
  return {
    event: eventName,
    data: dataLines.join('\n')
  };
}

async function postSseStream<TDone>(
  path: string,
  payload: unknown,
  callbacks: StreamCallbacks<TDone> = {}
): Promise<TDone> {
  const baseUrl = getApiBaseUrl();
  let response: Response;

  try {
    response = await fetch(`${baseUrl}${path}`, {
      method: 'POST',
      headers: buildHeaders(true),
      body: JSON.stringify(payload)
    });
  } catch {
    throw createUnreachableError(baseUrl);
  }

  if (!response.ok) {
    const errPayload = (await response.json().catch(() => null)) as ApiErrorPayload | null;
    throw new WebApiError({
      code: errPayload?.code ?? `HTTP_${response.status}`,
      status: response.status,
      message: errPayload?.message ?? `AI request failed with status ${response.status}.`,
      quota: errPayload?.quota
    });
  }

  if (!response.body) {
    throw new WebApiError({
      code: 'EMPTY_STREAM',
      status: response.status,
      message: 'Streaming response body is unavailable in this browser environment.'
    });
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let donePayload: TDone | null = null;

  const processFrame = (frame: ParsedSseFrame) => {
    let parsedData: unknown;
    try {
      parsedData = JSON.parse(frame.data);
    } catch {
      return;
    }

    if (frame.event === 'meta') {
      callbacks.onMeta?.(parsedData as StreamMetaEvent);
    } else if (frame.event === 'chunk') {
      callbacks.onChunk?.(parsedData as StreamChunkEvent);
    } else if (frame.event === 'done') {
      donePayload = parsedData as TDone;
      callbacks.onDone?.(donePayload);
    } else if (frame.event === 'error') {
      const streamErr = parsedData as StreamErrorEvent;
      throw new WebApiError({
        code: streamErr.code || 'AI_STREAM_ERROR',
        status: 500,
        message: streamErr.message || 'AI streaming failed.'
      });
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) {
      buffer += decoder.decode();
      break;
    }

    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split(/\r?\n\r?\n/);
    buffer = parts.pop() ?? '';

    for (const part of parts) {
      const trimmed = part.trim();
      if (!trimmed) continue;
      const frame = parseSseBlock(trimmed);
      if (frame) {
        processFrame(frame);
      }
    }
  }

  if (buffer.trim()) {
    const frame = parseSseBlock(buffer.trim());
    if (frame) {
      processFrame(frame);
    }
  }

  if (!donePayload) {
    throw new WebApiError({
      code: 'INCOMPLETE_STREAM',
      status: 500,
      message: 'The AI stream closed before returning a completed output. Please try again.'
    });
  }

  return donePayload;
}

export async function streamSeoOptimize(
  payload: SeoOptimizeRequest,
  callbacks?: StreamCallbacks<StreamSeoDoneEvent>
): Promise<StreamSeoDoneEvent> {
  return postSseStream<StreamSeoDoneEvent>('/api/v1/optimize', payload, callbacks);
}

export async function streamReviewReply(
  payload: ReviewReplyRequest,
  callbacks?: StreamCallbacks<StreamReplyDoneEvent>
): Promise<StreamReplyDoneEvent> {
  return postSseStream<StreamReplyDoneEvent>('/api/v1/reply', payload, callbacks);
}
