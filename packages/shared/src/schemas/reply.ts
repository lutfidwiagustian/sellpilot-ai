import { z } from 'zod';
import { PLATFORM_IDS } from '../constants/platforms.js';
import { LanguagePreferenceSchema, OUTPUT_LANGUAGES } from './seo.js';

export const REPLY_TONES = ['friendly', 'professional', 'empathetic'] as const;
export type ReplyTone = (typeof REPLY_TONES)[number];

export const ReviewReplyRequestSchema = z.object({
  platform: z.enum(PLATFORM_IDS),
  rating: z.number().int().min(1).max(5),
  reviewText: z.string().trim().min(2, 'Review text is required').max(2000),
  productTitle: z.string().trim().max(260).optional(),
  buyerName: z.string().trim().max(80).optional(),
  tone: z.enum(REPLY_TONES).optional().default('friendly'),
  language: LanguagePreferenceSchema.optional().default('auto'),
  preferProModel: z.boolean().optional().default(false)
});
export type ReviewReplyRequest = z.infer<typeof ReviewReplyRequestSchema>;

export const ReviewReplyOptionSchema = z.object({
  toneLabel: z.string().trim().min(2).max(60),
  replyText: z.string().trim().min(5).max(1200)
});
export type ReviewReplyOption = z.infer<typeof ReviewReplyOptionSchema>;

export const ReviewReplyResultSchema = z.object({
  detectedLanguage: z.enum(OUTPUT_LANGUAGES),
  replies: z.array(ReviewReplyOptionSchema).length(3)
});
export type ReviewReplyResult = z.infer<typeof ReviewReplyResultSchema>;
