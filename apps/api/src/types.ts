import type { ActorTier, EntitlementStatus, QuotaSnapshot } from '@sellpilot/shared';

export interface WorkerBindings {
  DB: D1Database;
  ENVIRONMENT?: string;
  APP_WEB_URL?: string;
  MIDTRANS_IS_PRODUCTION?: string;
  DODO_API_BASE_URL?: string;
  // Secrets (configured exclusively via Cloudflare Workers Secrets / .dev.vars)
  GEMINI_API_KEY: string;
  JWT_SECRET: string;
  DEVICE_HASH_SALT: string;
  MIDTRANS_SERVER_KEY: string;
  MIDTRANS_CLIENT_KEY?: string;
  DODO_API_KEY: string;
  DODO_WEBHOOK_SECRET: string;
  DODO_PRODUCT_PRO_USD?: string;
  DODO_PRODUCT_SHOP_USD?: string;
  RESEND_API_KEY?: string;
  RESEND_FROM_EMAIL?: string;
}

export interface ResolvedActor {
  authenticated: boolean;
  userId: string | null;
  email: string | null;
  deviceHash: string | null;
  tier: ActorTier;
  status: EntitlementStatus;
  quota: QuotaSnapshot;
}

export interface HonoVariables {
  actor: ResolvedActor;
}
