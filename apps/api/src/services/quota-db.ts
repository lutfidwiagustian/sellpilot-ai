import {
  PLAN_CATALOG,
  QUOTA_LIMITS,
  isPaidProPlan,
  type BrandProfile,
  type EntitlementStatus,
  type PaymentProvider,
  type PlanId,
  type PlatformId,
  type QuotaSnapshot
} from '@sellpilot/shared';

interface EntitlementRow {
  user_id: string;
  plan: PlanId;
  status: EntitlementStatus;
  monthly_quota: number;
  used_this_cycle: number;
  cycle_reset_at: string;
}

interface AnonymousUsageRow {
  device_hash: string;
  used_count: number;
}

interface UserRow {
  id: string;
  email: string;
  country_code: string;
}

interface BrandProfileRow {
  shop_name: string | null;
  tone_preference: 'friendly' | 'professional' | 'empathetic' | null;
  return_policy_summary: string | null;
  custom_instructions: string | null;
}

export function computeNextCycleResetIso(fromDate = new Date()): string {
  const next = new Date(fromDate.getTime() + 30 * 24 * 60 * 60 * 1000);
  return next.toISOString();
}

export async function getOrRefreshUserQuota(
  db: D1Database,
  userId: string,
  email: string
): Promise<{ tier: PlanId; status: EntitlementStatus; snapshot: QuotaSnapshot }> {
  let row = await db
    .prepare(
      `SELECT user_id, plan, status, monthly_quota, used_this_cycle, cycle_reset_at
       FROM entitlements WHERE user_id = ?1`
    )
    .bind(userId)
    .first<EntitlementRow>();

  const now = new Date();
  if (!row) {
    const resetAt = computeNextCycleResetIso(now);
    await db
      .prepare(
        `INSERT INTO entitlements (user_id, plan, status, monthly_quota, used_this_cycle, cycle_reset_at)
         VALUES (?1, 'free', 'active', ?2, 0, ?3)`
      )
      .bind(userId, QUOTA_LIMITS.FREE_LOGIN_MONTHLY, resetAt)
      .run();

    row = {
      user_id: userId,
      plan: 'free',
      status: 'active',
      monthly_quota: QUOTA_LIMITS.FREE_LOGIN_MONTHLY,
      used_this_cycle: 0,
      cycle_reset_at: resetAt
    };
  } else if (new Date(row.cycle_reset_at).getTime() <= now.getTime()) {
    // Monthly cycle expired: if canceled/past_due downgrade to free, otherwise refresh plan cycle
    const nextPlan: PlanId = row.status === 'active' ? row.plan : 'free';
    const nextStatus: EntitlementStatus = 'active';
    const nextQuota = PLAN_CATALOG[nextPlan].monthlyQuota;
    const nextResetAt = computeNextCycleResetIso(now);

    await db
      .prepare(
        `UPDATE entitlements
         SET plan = ?1, status = ?2, monthly_quota = ?3, used_this_cycle = 0, cycle_reset_at = ?4, updated_at = CURRENT_TIMESTAMP
         WHERE user_id = ?5`
      )
      .bind(nextPlan, nextStatus, nextQuota, nextResetAt, userId)
      .run();

    row = {
      user_id: userId,
      plan: nextPlan,
      status: nextStatus,
      monthly_quota: nextQuota,
      used_this_cycle: 0,
      cycle_reset_at: nextResetAt
    };
  }

  const effectiveActive =
    row.status === 'active' ||
    (row.status === 'canceled' && new Date(row.cycle_reset_at).getTime() > now.getTime());
  const effectivePlan: PlanId = effectiveActive ? row.plan : 'free';
  const catalog = PLAN_CATALOG[effectivePlan];
  const effectiveQuotaLimit = effectiveActive ? row.monthly_quota : catalog.monthlyQuota;
  const remaining = Math.max(0, effectiveQuotaLimit - row.used_this_cycle);

  return {
    tier: effectivePlan,
    status: row.status,
    snapshot: {
      authenticated: true,
      email,
      tier: effectivePlan,
      status: row.status,
      quotaLimit: effectiveQuotaLimit,
      quotaUsed: row.used_this_cycle,
      quotaRemaining: remaining,
      cycleResetAt: row.cycle_reset_at,
      supportsProModel: catalog.supportsProModel && isPaidProPlan(effectivePlan),
      supportsBrandVoice: catalog.supportsBrandVoice && isPaidProPlan(effectivePlan)
    }
  };
}

export async function getAnonymousQuota(db: D1Database, deviceHash: string): Promise<QuotaSnapshot> {
  const row = await db
    .prepare(`SELECT device_hash, used_count FROM anonymous_usage WHERE device_hash = ?1`)
    .bind(deviceHash)
    .first<AnonymousUsageRow>();

  const used = row?.used_count ?? 0;
  const limit = QUOTA_LIMITS.ANONYMOUS_TRIAL_TOTAL;
  return {
    authenticated: false,
    email: null,
    tier: 'anonymous',
    status: 'active',
    quotaLimit: limit,
    quotaUsed: used,
    quotaRemaining: Math.max(0, limit - used),
    cycleResetAt: null,
    supportsProModel: false,
    supportsBrandVoice: false
  };
}

export async function ensureUserAndEntitlement(
  db: D1Database,
  email: string,
  authProvider: 'google' | 'email',
  countryCode = 'ID'
): Promise<UserRow> {
  const normalizedEmail = email.trim().toLowerCase();
  const existing = await db
    .prepare(`SELECT id, email, country_code FROM users WHERE email = ?1`)
    .bind(normalizedEmail)
    .first<UserRow>();

  if (existing) {
    return existing;
  }

  const userId = `usr_${crypto.randomUUID().replace(/-/g, '')}`;
  const resetAt = computeNextCycleResetIso();

  await db.batch([
    db
      .prepare(`INSERT INTO users (id, email, auth_provider, country_code) VALUES (?1, ?2, ?3, ?4)`)
      .bind(userId, normalizedEmail, authProvider, countryCode),
    db
      .prepare(
        `INSERT INTO entitlements (user_id, plan, status, monthly_quota, used_this_cycle, cycle_reset_at)
         VALUES (?1, 'free', 'active', ?2, 0, ?3)`
      )
      .bind(userId, QUOTA_LIMITS.FREE_LOGIN_MONTHLY, resetAt)
  ]);

  return {
    id: userId,
    email: normalizedEmail,
    country_code: countryCode
  };
}

export interface RecordUsageParams {
  userId: string | null;
  email: string | null;
  deviceHash: string | null;
  actionType: 'seo_optimize' | 'review_reply';
  platform: PlatformId;
  modelUsed: string;
  inputTokens: number;
  outputTokens: number;
}

/**
 * Atomically increments quota consumption and appends usage_logs via env.DB.batch([...]).
 */
export async function consumeQuotaAndLog(
  db: D1Database,
  params: RecordUsageParams
): Promise<QuotaSnapshot> {
  const logId = `ulg_${crypto.randomUUID().replace(/-/g, '')}`;

  if (params.userId && params.email) {
    await db.batch([
      db
        .prepare(
          `UPDATE entitlements
           SET used_this_cycle = used_this_cycle + 1, updated_at = CURRENT_TIMESTAMP
           WHERE user_id = ?1`
        )
        .bind(params.userId),
      db
        .prepare(
          `INSERT INTO usage_logs (id, user_id, device_hash, action_type, platform, model_used, input_tokens, output_tokens)
           VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8)`
        )
        .bind(
          logId,
          params.userId,
          params.deviceHash,
          params.actionType,
          params.platform,
          params.modelUsed,
          params.inputTokens,
          params.outputTokens
        )
    ]);

    const refreshed = await getOrRefreshUserQuota(db, params.userId, params.email);
    return refreshed.snapshot;
  }

  if (!params.deviceHash) {
    throw new Error('Missing both userId and deviceHash for quota consumption');
  }

  await db.batch([
    db
      .prepare(
        `INSERT INTO anonymous_usage (device_hash, used_count, first_seen_at, last_used_at)
         VALUES (?1, 1, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP)
         ON CONFLICT(device_hash) DO UPDATE SET
           used_count = used_count + 1,
           last_used_at = CURRENT_TIMESTAMP`
      )
      .bind(params.deviceHash),
    db
      .prepare(
        `INSERT INTO usage_logs (id, user_id, device_hash, action_type, platform, model_used, input_tokens, output_tokens)
         VALUES (?1, NULL, ?2, ?3, ?4, ?5, ?6, ?7)`
      )
      .bind(
        logId,
        params.deviceHash,
        params.actionType,
        params.platform,
        params.modelUsed,
        params.inputTokens,
        params.outputTokens
      )
  ]);

  return getAnonymousQuota(db, params.deviceHash);
}

export async function getUserBrandProfile(db: D1Database, userId: string): Promise<BrandProfile | null> {
  const row = await db
    .prepare(
      `SELECT shop_name, tone_preference, return_policy_summary, custom_instructions
       FROM brand_profiles WHERE user_id = ?1`
    )
    .bind(userId)
    .first<BrandProfileRow>();

  if (!row) return null;
  return {
    shopName: row.shop_name ?? '',
    tonePreference: row.tone_preference ?? 'friendly',
    returnPolicySummary: row.return_policy_summary ?? '',
    customInstructions: row.custom_instructions ?? ''
  };
}

export async function upsertUserBrandProfile(
  db: D1Database,
  userId: string,
  profile: BrandProfile
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO brand_profiles (user_id, shop_name, tone_preference, return_policy_summary, custom_instructions, updated_at)
       VALUES (?1, ?2, ?3, ?4, ?5, CURRENT_TIMESTAMP)
       ON CONFLICT(user_id) DO UPDATE SET
         shop_name = excluded.shop_name,
         tone_preference = excluded.tone_preference,
         return_policy_summary = excluded.return_policy_summary,
         custom_instructions = excluded.custom_instructions,
         updated_at = CURRENT_TIMESTAMP`
    )
    .bind(
      userId,
      profile.shopName,
      profile.tonePreference,
      profile.returnPolicySummary,
      profile.customInstructions
    )
    .run();
}

export interface WebhookEntitlementUpdate {
  eventId: string;
  provider: PaymentProvider;
  userId: string;
  plan: PlanId;
  status: EntitlementStatus;
  externalSubscriptionId: string;
}

/**
 * Idempotently applies a verified payment webhook update to entitlements using env.DB.batch.
 */
export async function applyVerifiedWebhookEntitlement(
  db: D1Database,
  update: WebhookEntitlementUpdate
): Promise<{ duplicate: boolean }> {
  const existingEvent = await db
    .prepare(`SELECT event_id FROM webhook_events WHERE event_id = ?1`)
    .bind(update.eventId)
    .first<{ event_id: string }>();

  if (existingEvent) {
    return { duplicate: true };
  }

  const catalog = PLAN_CATALOG[update.plan];
  const resetAt = computeNextCycleResetIso();

  await db.batch([
    db
      .prepare(
        `INSERT INTO webhook_events (event_id, provider, order_or_sub_id)
         VALUES (?1, ?2, ?3)`
      )
      .bind(update.eventId, update.provider, update.externalSubscriptionId),
    db
      .prepare(
        `INSERT INTO entitlements (
           user_id, plan, status, monthly_quota, used_this_cycle, cycle_reset_at,
           payment_provider, external_subscription_id, updated_at
         )
         VALUES (?1, ?2, ?3, ?4, 0, ?5, ?6, ?7, CURRENT_TIMESTAMP)
         ON CONFLICT(user_id) DO UPDATE SET
           plan = excluded.plan,
           status = excluded.status,
           monthly_quota = excluded.monthly_quota,
           used_this_cycle = CASE
             WHEN excluded.status = 'active' THEN 0
             ELSE entitlements.used_this_cycle
           END,
           cycle_reset_at = CASE
             WHEN excluded.status = 'active' THEN excluded.cycle_reset_at
             ELSE entitlements.cycle_reset_at
           END,
           payment_provider = excluded.payment_provider,
           external_subscription_id = excluded.external_subscription_id,
           updated_at = CURRENT_TIMESTAMP`
      )
      .bind(
        update.userId,
        update.plan,
        update.status,
        catalog.monthlyQuota,
        resetAt,
        update.provider,
        update.externalSubscriptionId
      )
  ]);

  return { duplicate: false };
}

export interface CancelSubscriptionDbResult {
  accessValidUntil: string | null;
  paymentProvider: string | null;
  externalSubscriptionId: string | null;
}

/**
 * 1-Click Cancel Subscription: sets entitlement status to 'canceled' while keeping
 * paid features active until cycle_reset_at (accessValidUntil).
 */
export async function cancelUserSubscription(
  db: D1Database,
  userId: string
): Promise<CancelSubscriptionDbResult> {
  await db
    .prepare(
      `UPDATE entitlements
       SET status = 'canceled', updated_at = CURRENT_TIMESTAMP
       WHERE user_id = ?1`
    )
    .bind(userId)
    .run();

  const row = await db
    .prepare(
      `SELECT cycle_reset_at, payment_provider, external_subscription_id
       FROM entitlements WHERE user_id = ?1`
    )
    .bind(userId)
    .first<{
      cycle_reset_at: string;
      payment_provider: string | null;
      external_subscription_id: string | null;
    }>();

  return {
    accessValidUntil: row?.cycle_reset_at ?? null,
    paymentProvider: row?.payment_provider ?? null,
    externalSubscriptionId: row?.external_subscription_id ?? null
  };
}

export async function storeEmailOtpChallenge(
  db: D1Database,
  email: string,
  codeHash: string,
  expiresAtIso: string
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO email_otp_challenges (email, code_hash, attempts, expires_at, created_at)
       VALUES (?1, ?2, 0, ?3, CURRENT_TIMESTAMP)
       ON CONFLICT(email) DO UPDATE SET
         code_hash = excluded.code_hash,
         attempts = 0,
         expires_at = excluded.expires_at,
         created_at = CURRENT_TIMESTAMP`
    )
    .bind(email.trim().toLowerCase(), codeHash, expiresAtIso)
    .run();
}

export async function verifyEmailOtpChallenge(
  db: D1Database,
  email: string,
  codeHash: string
): Promise<'ok' | 'expired' | 'invalid' | 'locked'> {
  const normalized = email.trim().toLowerCase();
  const row = await db
    .prepare(
      `SELECT code_hash, attempts, expires_at
       FROM email_otp_challenges WHERE email = ?1`
    )
    .bind(normalized)
    .first<{ code_hash: string; attempts: number; expires_at: string }>();

  if (!row) return 'invalid';
  if (row.attempts >= 5) return 'locked';
  if (new Date(row.expires_at).getTime() <= Date.now()) return 'expired';

  if (row.code_hash !== codeHash) {
    await db
      .prepare(`UPDATE email_otp_challenges SET attempts = attempts + 1 WHERE email = ?1`)
      .bind(normalized)
      .run();
    return 'invalid';
  }

  await db
    .prepare(`DELETE FROM email_otp_challenges WHERE email = ?1`)
    .bind(normalized)
    .run();
  return 'ok';
}
