export const PLAN_IDS = ['free', 'pro_idr', 'pro_usd', 'shop_usd'] as const;
export type PlanId = (typeof PLAN_IDS)[number];

export type ActorTier = 'anonymous' | PlanId;

export const ENTITLEMENT_STATUSES = ['active', 'canceled', 'past_due'] as const;
export type EntitlementStatus = (typeof ENTITLEMENT_STATUSES)[number];

export const PAYMENT_PROVIDERS = ['midtrans', 'dodo'] as const;
export type PaymentProvider = (typeof PAYMENT_PROVIDERS)[number];

export const AI_MODELS = {
  STANDARD: 'gemini-3.5-flash-lite',
  PRO: 'gemini-3.1-flash-lite'
} as const;
export type AiModelId = (typeof AI_MODELS)[keyof typeof AI_MODELS];

export const QUOTA_LIMITS = {
  ANONYMOUS_TRIAL_TOTAL: 5,
  FREE_LOGIN_MONTHLY: 20,
  PRO_IDR_MONTHLY: 500,
  PRO_USD_MONTHLY: 500,
  SHOP_USD_MONTHLY: 2000
} as const;

export interface PlanCatalogItem {
  id: PlanId;
  name: string;
  currency: 'IDR' | 'USD';
  priceAmount: number;
  priceDisplay: string;
  periodLabel: string;
  monthlyQuota: number;
  provider: PaymentProvider | null;
  supportsProModel: boolean;
  supportsBrandVoice: boolean;
}

export const PLAN_CATALOG: Record<PlanId, PlanCatalogItem> = {
  free: {
    id: 'free',
    name: 'Free Starter',
    currency: 'USD',
    priceAmount: 0,
    priceDisplay: 'Free',
    periodLabel: '/ month',
    monthlyQuota: QUOTA_LIMITS.FREE_LOGIN_MONTHLY,
    provider: null,
    supportsProModel: false,
    supportsBrandVoice: false
  },
  pro_idr: {
    id: 'pro_idr',
    name: 'Pro Seller Indonesia',
    currency: 'IDR',
    priceAmount: 79000,
    priceDisplay: 'Rp79.000',
    periodLabel: '/ bulan',
    monthlyQuota: QUOTA_LIMITS.PRO_IDR_MONTHLY,
    provider: 'midtrans',
    supportsProModel: true,
    supportsBrandVoice: true
  },
  pro_usd: {
    id: 'pro_usd',
    name: 'Pro Global Seller',
    currency: 'USD',
    priceAmount: 12,
    priceDisplay: '$12',
    periodLabel: '/ month',
    monthlyQuota: QUOTA_LIMITS.PRO_USD_MONTHLY,
    provider: 'dodo',
    supportsProModel: true,
    supportsBrandVoice: true
  },
  shop_usd: {
    id: 'shop_usd',
    name: 'Shop High-Volume',
    currency: 'USD',
    priceAmount: 24,
    priceDisplay: '$24',
    periodLabel: '/ month',
    monthlyQuota: QUOTA_LIMITS.SHOP_USD_MONTHLY,
    provider: 'dodo',
    supportsProModel: true,
    supportsBrandVoice: true
  }
} as const;

export function isPaidProPlan(plan: ActorTier): plan is 'pro_idr' | 'pro_usd' | 'shop_usd' {
  return plan === 'pro_idr' || plan === 'pro_usd' || plan === 'shop_usd';
}
