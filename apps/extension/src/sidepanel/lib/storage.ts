import type { MvpPlatformId, QuotaSnapshot } from '@sellpilot/shared';

export interface StoredSessionState {
  deviceId: string;
  authToken: string | null;
  userEmail: string | null;
  apiBaseUrl: string;
  cachedQuota: QuotaSnapshot | null;
  lastPlatform: MvpPlatformId;
}

const KEYS = {
  DEVICE_ID: 'sellpilot_device_id',
  AUTH_TOKEN: 'sellpilot_auth_token',
  USER_EMAIL: 'sellpilot_user_email',
  API_BASE_URL: 'sellpilot_api_base_url',
  CACHED_QUOTA: 'sellpilot_cached_quota',
  LAST_PLATFORM: 'sellpilot_last_platform'
} as const;

const DEFAULT_API_BASE_URL =
  (import.meta.env?.VITE_API_BASE_URL as string | undefined) || 'http://127.0.0.1:8787';

function hasChromeStorage(): boolean {
  return typeof chrome !== 'undefined' && Boolean(chrome.storage?.local);
}

async function rawGet(keys: readonly string[]): Promise<Record<string, unknown>> {
  if (hasChromeStorage()) {
    return chrome.storage.local.get([...keys]);
  }
  const out: Record<string, unknown> = {};
  for (const key of keys) {
    const item = window.localStorage.getItem(key);
    if (item !== null) {
      try {
        out[key] = JSON.parse(item);
      } catch {
        out[key] = item;
      }
    }
  }
  return out;
}

async function rawSet(items: Record<string, unknown>): Promise<void> {
  if (hasChromeStorage()) {
    await chrome.storage.local.set(items);
    return;
  }
  for (const [k, v] of Object.entries(items)) {
    window.localStorage.setItem(k, JSON.stringify(v));
  }
}

export async function loadSessionState(): Promise<StoredSessionState> {
  const data = await rawGet(Object.values(KEYS));

  let deviceId = typeof data[KEYS.DEVICE_ID] === 'string' ? (data[KEYS.DEVICE_ID] as string) : '';
  if (deviceId.length < 16) {
    deviceId = `spdev_${crypto.randomUUID().replace(/-/g, '')}`;
    await rawSet({ [KEYS.DEVICE_ID]: deviceId });
  }

  const lastPlatform = data[KEYS.LAST_PLATFORM] === 'shopee' ? 'shopee' : 'etsy';

  return {
    deviceId,
    authToken: typeof data[KEYS.AUTH_TOKEN] === 'string' ? (data[KEYS.AUTH_TOKEN] as string) : null,
    userEmail: typeof data[KEYS.USER_EMAIL] === 'string' ? (data[KEYS.USER_EMAIL] as string) : null,
    apiBaseUrl:
      typeof data[KEYS.API_BASE_URL] === 'string' && (data[KEYS.API_BASE_URL] as string).startsWith('http')
        ? (data[KEYS.API_BASE_URL] as string)
        : DEFAULT_API_BASE_URL,
    cachedQuota:
      typeof data[KEYS.CACHED_QUOTA] === 'object' && data[KEYS.CACHED_QUOTA] !== null
        ? (data[KEYS.CACHED_QUOTA] as QuotaSnapshot)
        : null,
    lastPlatform
  };
}

export async function saveAuthSession(params: {
  authToken: string | null;
  userEmail: string | null;
  quota?: QuotaSnapshot | null;
}): Promise<void> {
  await rawSet({
    [KEYS.AUTH_TOKEN]: params.authToken,
    [KEYS.USER_EMAIL]: params.userEmail,
    ...(params.quota !== undefined ? { [KEYS.CACHED_QUOTA]: params.quota } : {})
  });
}

export async function saveCachedQuota(quota: QuotaSnapshot): Promise<void> {
  await rawSet({ [KEYS.CACHED_QUOTA]: quota });
}

export async function saveLastPlatform(platform: MvpPlatformId): Promise<void> {
  await rawSet({ [KEYS.LAST_PLATFORM]: platform });
}
