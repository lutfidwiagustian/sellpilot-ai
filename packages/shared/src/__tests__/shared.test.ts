import { describe, expect, it } from 'vitest';
import {
  ALLOWED_MANIFEST_HOST_PERMISSIONS,
  ALLOWED_MANIFEST_PERMISSIONS,
  PLATFORM_RULES,
  QUOTA_LIMITS,
  detectPlatformFromUrl,
  evaluateTags,
  evaluateTitleLength,
  sanitizeDomText,
  SeoOptimizeRequestSchema,
  ReviewReplyRequestSchema
} from '../index.js';

describe('@sellpilot/shared constants & evaluation rules', () => {
  it('enforces Etsy 140-char title and 13x20-char tag limits', () => {
    expect(PLATFORM_RULES.etsy.titleMaxChars).toBe(140);
    expect(PLATFORM_RULES.etsy.maxTags).toBe(13);
    expect(PLATFORM_RULES.etsy.tagMaxChars).toBe(20);

    const optimalTitle = 'Handmade Leather Minimalist Wallet Personalized Slim Card Holder Gift for Him Anniversary Present';
    expect(evaluateTitleLength(optimalTitle, 'etsy').status).toBe('optimal');

    const overTitle = 'A'.repeat(141);
    expect(evaluateTitleLength(overTitle, 'etsy').status).toBe('over_limit');

    const tagsEval = evaluateTags(['leather wallet', 'this tag is way over twenty chars', 'Leather Wallet'], 'etsy');
    expect(tagsEval.items[1]?.isOverLimit).toBe(true);
    expect(tagsEval.items[2]?.isDuplicate).toBe(true);
    expect(tagsEval.hasInvalidTags).toBe(true);
  });

  it('enforces Shopee 100-255 title rules and 5/20 freemium quotas', () => {
    expect(PLATFORM_RULES.shopee.titleMinRecommendedChars).toBe(100);
    expect(PLATFORM_RULES.shopee.titleMaxChars).toBe(255);
    expect(QUOTA_LIMITS.ANONYMOUS_TRIAL_TOTAL).toBe(5);
    expect(QUOTA_LIMITS.FREE_LOGIN_MONTHLY).toBe(20);

    expect(evaluateTitleLength('Tas Selempang Wanita', 'shopee').status).toBe('too_short');
    expect(evaluateTitleLength('T'.repeat(120), 'shopee').status).toBe('optimal');
  });

  it('detects supported marketplace domains accurately and strictly limits manifest permissions', () => {
    expect(detectPlatformFromUrl('https://www.etsy.com/your/shops/me/tools/listings')).toBe('etsy');
    expect(detectPlatformFromUrl('https://seller.shopee.co.id/portal/product/list/all')).toBe('shopee');
    expect(detectPlatformFromUrl('https://evil-etsy.com.attacker.io/phish')).toBeNull();
    expect(ALLOWED_MANIFEST_PERMISSIONS).toEqual(['activeTab', 'sidePanel', 'storage']);
    expect(ALLOWED_MANIFEST_HOST_PERMISSIONS).toHaveLength(4);
  });

  it('sanitizes HTML and control characters from DOM input', () => {
    const dirty = '<script>alert(1)</script><div>Kalung   Emas\u0000\u0007 <b>Cantik</b></div>';
    expect(sanitizeDomText(dirty)).toBe('Kalung Emas Cantik');
  });

  it('validates SEO and Review Reply requests with Zod', () => {
    const seoParsed = SeoOptimizeRequestSchema.safeParse({
      platform: 'etsy',
      title: 'Minimalist Ceramic Mug'
    });
    expect(seoParsed.success).toBe(true);

    const replyInvalid = ReviewReplyRequestSchema.safeParse({
      platform: 'shopee',
      rating: 6,
      reviewText: 'Bagus'
    });
    expect(replyInvalid.success).toBe(false);
  });
});
