import { z } from 'zod';
import { PLATFORM_IDS } from '../constants/platforms.js';

export const LANGUAGE_PREFERENCES = ['auto', 'en', 'id', 'es', 'de', 'fr', 'pt'] as const;
export const LanguagePreferenceSchema = z.enum(LANGUAGE_PREFERENCES);
export type LanguagePreference = z.infer<typeof LanguagePreferenceSchema>;

export const OUTPUT_LANGUAGES = ['en', 'id', 'es', 'de', 'fr', 'pt'] as const;
export type OutputLanguage = (typeof OUTPUT_LANGUAGES)[number];

export const LANGUAGE_OPTIONS: ReadonlyArray<{ value: LanguagePreference; label: string }> = [
  { value: 'auto', label: 'Auto-Detect' },
  { value: 'en', label: 'English (EN)' },
  { value: 'id', label: 'Bahasa Indonesia (ID)' },
  { value: 'es', label: 'Español (ES)' },
  { value: 'de', label: 'Deutsch (DE)' },
  { value: 'fr', label: 'Français (FR)' },
  { value: 'pt', label: 'Português (PT)' }
];

export const SeoOptimizeRequestSchema = z.object({
  platform: z.enum(PLATFORM_IDS),
  title: z.string().trim().min(2, 'Product title must be at least 2 characters').max(300),
  description: z.string().trim().max(4000).optional().default(''),
  tags: z.array(z.string().trim().max(60)).max(25).optional().default([]),
  categoryHint: z.string().trim().max(160).optional(),
  language: LanguagePreferenceSchema.optional().default('auto'),
  preferProModel: z.boolean().optional().default(false)
});
export type SeoOptimizeRequest = z.infer<typeof SeoOptimizeRequestSchema>;

export const SeoTitleOptionSchema = z.object({
  angle: z.string().trim().min(1).max(60),
  title: z.string().trim().min(5).max(300)
});
export type SeoTitleOption = z.infer<typeof SeoTitleOptionSchema>;

export const SeoStructuredDescriptionSchema = z.object({
  hook: z.string().trim().min(5).max(800),
  bullets: z.array(z.string().trim().min(3).max(300)).min(3).max(8),
  closingNote: z.string().trim().max(500).optional().default('')
});
export type SeoStructuredDescription = z.infer<typeof SeoStructuredDescriptionSchema>;

export const SeoOptimizeResultSchema = z.object({
  titles: z.array(SeoTitleOptionSchema).length(3),
  tags: z.array(z.string().trim().min(1).max(60)).length(13),
  description: SeoStructuredDescriptionSchema
});
export type SeoOptimizeResult = z.infer<typeof SeoOptimizeResultSchema>;
