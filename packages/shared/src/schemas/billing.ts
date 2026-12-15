import { z } from 'zod';

export const MidtransCheckoutRequestSchema = z.object({
  plan: z.literal('pro_idr').optional().default('pro_idr'),
  returnUrl: z.string().url().optional()
});
export type MidtransCheckoutRequest = z.infer<typeof MidtransCheckoutRequestSchema>;

export const DodoCheckoutRequestSchema = z.object({
  plan: z.enum(['pro_usd', 'shop_usd']),
  returnUrl: z.string().url().optional()
});
export type DodoCheckoutRequest = z.infer<typeof DodoCheckoutRequestSchema>;

export const CheckoutSessionResponseSchema = z.object({
  provider: z.enum(['midtrans', 'dodo']),
  plan: z.enum(['pro_idr', 'pro_usd', 'shop_usd']),
  orderId: z.string(),
  checkoutUrl: z.string().url(),
  snapToken: z.string().optional()
});
export type CheckoutSessionResponse = z.infer<typeof CheckoutSessionResponseSchema>;

export const CancelSubscriptionRequestSchema = z.object({
  reason: z.string().trim().max(300).optional()
});
export type CancelSubscriptionRequest = z.infer<typeof CancelSubscriptionRequestSchema>;

export const CancelSubscriptionResponseSchema = z.object({
  ok: z.boolean(),
  status: z.literal('canceled'),
  accessValidUntil: z.string().nullable(),
  providerSynced: z.boolean().optional(),
  message: z.string()
});
export type CancelSubscriptionResponse = z.infer<typeof CancelSubscriptionResponseSchema>;

export const FeedbackSubmissionRequestSchema = z.object({
  category: z.enum(['feature_request', 'bug_report', 'pricing', 'general']).optional().default('general'),
  message: z.string().trim().min(3, 'Feedback must be at least 3 characters').max(1000),
  platformContext: z.string().trim().max(60).optional()
});
export type FeedbackSubmissionRequest = z.infer<typeof FeedbackSubmissionRequestSchema>;

