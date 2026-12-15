-- SellPilot AI v1.0 — Cloudflare D1 Initial Schema Migration
-- Matches PRD Section 4.4 + idempotent webhook tracking and indexes

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  email TEXT UNIQUE NOT NULL,
  auth_provider TEXT NOT NULL,
  country_code TEXT DEFAULT 'ID',
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS entitlements (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  plan TEXT NOT NULL DEFAULT 'free',          -- 'free' | 'pro_idr' | 'pro_usd' | 'shop_usd'
  status TEXT NOT NULL DEFAULT 'active',      -- 'active' | 'canceled' | 'past_due'
  monthly_quota INTEGER NOT NULL DEFAULT 20,
  used_this_cycle INTEGER NOT NULL DEFAULT 0,
  cycle_reset_at DATETIME NOT NULL,
  payment_provider TEXT,                      -- 'midtrans' | 'dodo'
  external_subscription_id TEXT,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS anonymous_usage (
  device_hash TEXT PRIMARY KEY,
  used_count INTEGER NOT NULL DEFAULT 0,
  first_seen_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  last_used_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS usage_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  device_hash TEXT,
  action_type TEXT NOT NULL,                  -- 'seo_optimize' | 'review_reply'
  platform TEXT NOT NULL,                     -- 'etsy' | 'shopee' | 'shopify' | 'tokopedia'
  model_used TEXT NOT NULL,
  input_tokens INTEGER DEFAULT 0,
  output_tokens INTEGER DEFAULT 0,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS brand_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id),
  shop_name TEXT,
  tone_preference TEXT DEFAULT 'friendly',
  return_policy_summary TEXT,
  custom_instructions TEXT,
  updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS webhook_events (
  event_id TEXT PRIMARY KEY,
  provider TEXT NOT NULL,                     -- 'midtrans' | 'dodo'
  order_or_sub_id TEXT,
  processed_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX IF NOT EXISTS idx_usage_logs_user_created
  ON usage_logs(user_id, created_at);

CREATE INDEX IF NOT EXISTS idx_usage_logs_device_created
  ON usage_logs(device_hash, created_at);

CREATE INDEX IF NOT EXISTS idx_entitlements_ext_sub
  ON entitlements(payment_provider, external_subscription_id);
