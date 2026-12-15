export const PLATFORM_IDS = ['etsy', 'shopee', 'shopify', 'tokopedia'] as const;
export type PlatformId = (typeof PLATFORM_IDS)[number];

export const MVP_ACTIVE_PLATFORMS = ['etsy', 'shopee'] as const;
export type MvpPlatformId = (typeof MVP_ACTIVE_PLATFORMS)[number];

export interface PlatformSeoRules {
  id: PlatformId;
  label: string;
  mvpEnabled: boolean;
  hostPatterns: readonly string[];
  titleMinRecommendedChars: number;
  titleMaxChars: number;
  maxTags: number;
  tagMaxChars: number;
  descriptionMaxInputChars: number;
  reviewMaxInputChars: number;
  defaultLanguage: 'en' | 'id';
}

export const PLATFORM_RULES: Record<PlatformId, PlatformSeoRules> = {
  etsy: {
    id: 'etsy',
    label: 'Etsy',
    mvpEnabled: true,
    hostPatterns: ['*://*.etsy.com/*'],
    titleMinRecommendedChars: 80,
    titleMaxChars: 140,
    maxTags: 13,
    tagMaxChars: 20,
    descriptionMaxInputChars: 4000,
    reviewMaxInputChars: 2000,
    defaultLanguage: 'en'
  },
  shopee: {
    id: 'shopee',
    label: 'Shopee Seller Centre',
    mvpEnabled: true,
    hostPatterns: ['*://seller.shopee.co.id/*'],
    titleMinRecommendedChars: 100,
    titleMaxChars: 255,
    maxTags: 13,
    tagMaxChars: 40,
    descriptionMaxInputChars: 4000,
    reviewMaxInputChars: 2000,
    defaultLanguage: 'id'
  },
  shopify: {
    id: 'shopify',
    label: 'Shopify Admin',
    mvpEnabled: false,
    hostPatterns: ['*://admin.shopify.com/*'],
    titleMinRecommendedChars: 50,
    titleMaxChars: 70,
    maxTags: 13,
    tagMaxChars: 40,
    descriptionMaxInputChars: 4000,
    reviewMaxInputChars: 2000,
    defaultLanguage: 'en'
  },
  tokopedia: {
    id: 'tokopedia',
    label: 'Tokopedia Seller',
    mvpEnabled: false,
    hostPatterns: ['*://seller.tokopedia.com/*'],
    titleMinRecommendedChars: 70,
    titleMaxChars: 255,
    maxTags: 13,
    tagMaxChars: 40,
    descriptionMaxInputChars: 4000,
    reviewMaxInputChars: 2000,
    defaultLanguage: 'id'
  }
} as const;

export const ALLOWED_MANIFEST_HOST_PERMISSIONS = [
  '*://*.etsy.com/*',
  '*://seller.shopee.co.id/*',
  '*://seller.tokopedia.com/*',
  '*://admin.shopify.com/*'
] as const;

export const ALLOWED_MANIFEST_PERMISSIONS = [
  'activeTab',
  'sidePanel',
  'storage'
] as const;

export function detectPlatformFromUrl(url: string | undefined | null): PlatformId | null {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    const host = parsed.hostname.toLowerCase();
    if (host === 'etsy.com' || host.endsWith('.etsy.com')) return 'etsy';
    if (host === 'seller.shopee.co.id') return 'shopee';
    if (host === 'seller.tokopedia.com') return 'tokopedia';
    if (host === 'admin.shopify.com') return 'shopify';
    return null;
  } catch {
    return null;
  }
}
