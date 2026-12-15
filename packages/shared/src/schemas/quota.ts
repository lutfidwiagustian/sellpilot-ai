import { z } from 'zod';
import { ENTITLEMENT_STATUSES, PLAN_IDS } from '../constants/plans.js';

export const QuotaSnapshotSchema = z.object({
  authenticated: z.boolean(),
  email: z.string().email().nullable(),
  tier: z.enum(['anonymous', ...PLAN_IDS]),
  status: z.enum(ENTITLEMENT_STATUSES),
  quotaLimit: z.number().int().nonnegative(),
  quotaUsed: z.number().int().nonnegative(),
  quotaRemaining: z.number().int().nonnegative(),
  cycleResetAt: z.string().nullable(),
  supportsProModel: z.boolean(),
  supportsBrandVoice: z.boolean()
});
export type QuotaSnapshot = z.infer<typeof QuotaSnapshotSchema>;

export const GoogleAuthRequestSchema = z.object({
  idToken: z.string().min(10),
  countryCode: z.string().length(2).toUpperCase().optional().default('ID')
});
export type GoogleAuthRequest = z.infer<typeof GoogleAuthRequestSchema>;

export const EmailOtpRequestSchema = z.object({
  email: z.string().trim().toLowerCase().email()
});
export type EmailOtpRequest = z.infer<typeof EmailOtpRequestSchema>;

export const EmailOtpSendResponseSchema = z.object({
  ok: z.boolean(),
  delivery: z.enum(['email', 'dev_preview']),
  expiresInSeconds: z.number().int().positive(),
  devPreviewCode: z.string().optional()
});
export type EmailOtpSendResponse = z.infer<typeof EmailOtpSendResponseSchema>;

export const EmailQuickLoginRequestSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  verificationCode: z.string().trim().regex(/^\d{6}$/, 'Enter the 6-digit verification code'),
  countryCode: z.string().length(2).toUpperCase().optional().default('ID')
});
export type EmailQuickLoginRequest = z.infer<typeof EmailQuickLoginRequestSchema>;

export const AuthSuccessResponseSchema = z.object({
  token: z.string().min(10),
  user: z.object({
    id: z.string(),
    email: z.string().email(),
    countryCode: z.string()
  }),
  quota: QuotaSnapshotSchema
});
export type AuthSuccessResponse = z.infer<typeof AuthSuccessResponseSchema>;

export const BrandProfileSchema = z.object({
  shopName: z.string().trim().max(100).optional().default(''),
  tonePreference: z.enum(['friendly', 'professional', 'empathetic']).optional().default('friendly'),
  returnPolicySummary: z.string().trim().max(500).optional().default(''),
  customInstructions: z.string().trim().max(500).optional().default('')
});
export type BrandProfile = z.infer<typeof BrandProfileSchema>;
