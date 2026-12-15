import { PLATFORM_RULES, type PlatformId } from '../constants/platforms.js';

/**
 * Strips raw HTML tags, control characters, and excessive whitespace
 * from marketplace DOM text before sending to the API or AI model.
 */
export function sanitizeDomText(raw: string, maxChars = 4000): string {
  if (!raw) return '';
  const withoutTags = raw
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ');

  // Remove ASCII control characters except newline (\n) and tab (\t)
  // eslint-disable-next-line no-control-regex
  const withoutControls = withoutTags.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '');

  const normalizedLines = withoutControls
    .split(/\r?\n/)
    .map((line) => line.replace(/[ \t]+/g, ' ').trim())
    .filter((line, idx, arr) => !(line === '' && arr[idx - 1] === ''))
    .join('\n')
    .trim();

  if (normalizedLines.length <= maxChars) {
    return normalizedLines;
  }
  return normalizedLines.slice(0, maxChars).trim();
}

export function countChars(text: string): number {
  return Array.from(text.trim()).length;
}

export interface TitleLengthEvaluation {
  charCount: number;
  minRecommended: number;
  maxAllowed: number;
  status: 'empty' | 'too_short' | 'optimal' | 'over_limit';
  remainingChars: number;
}

export function evaluateTitleLength(title: string, platform: PlatformId): TitleLengthEvaluation {
  const rules = PLATFORM_RULES[platform];
  const charCount = countChars(title);
  const remainingChars = rules.titleMaxChars - charCount;

  if (charCount === 0) {
    return {
      charCount,
      minRecommended: rules.titleMinRecommendedChars,
      maxAllowed: rules.titleMaxChars,
      status: 'empty',
      remainingChars
    };
  }
  if (charCount > rules.titleMaxChars) {
    return {
      charCount,
      minRecommended: rules.titleMinRecommendedChars,
      maxAllowed: rules.titleMaxChars,
      status: 'over_limit',
      remainingChars
    };
  }
  if (charCount < rules.titleMinRecommendedChars) {
    return {
      charCount,
      minRecommended: rules.titleMinRecommendedChars,
      maxAllowed: rules.titleMaxChars,
      status: 'too_short',
      remainingChars
    };
  }
  return {
    charCount,
    minRecommended: rules.titleMinRecommendedChars,
    maxAllowed: rules.titleMaxChars,
    status: 'optimal',
    remainingChars
  };
}

export interface TagEvaluationItem {
  tag: string;
  charCount: number;
  maxChars: number;
  isOverLimit: boolean;
  isDuplicate: boolean;
}

export interface TagsEvaluationSummary {
  items: TagEvaluationItem[];
  totalTags: number;
  maxTags: number;
  isOverTagCount: boolean;
  hasInvalidTags: boolean;
}

export function evaluateTags(tags: readonly string[], platform: PlatformId): TagsEvaluationSummary {
  const rules = PLATFORM_RULES[platform];
  const seen = new Set<string>();
  const items: TagEvaluationItem[] = [];

  for (const rawTag of tags) {
    const cleaned = sanitizeDomText(rawTag, 120).replace(/\n/g, ' ').trim();
    if (!cleaned) continue;
    const normalizedKey = cleaned.toLowerCase();
    const charCount = countChars(cleaned);
    const isDuplicate = seen.has(normalizedKey);
    seen.add(normalizedKey);
    items.push({
      tag: cleaned,
      charCount,
      maxChars: rules.tagMaxChars,
      isOverLimit: charCount > rules.tagMaxChars,
      isDuplicate
    });
  }

  const isOverTagCount = items.length > rules.maxTags;
  const hasInvalidTags =
    isOverTagCount || items.some((item) => item.isOverLimit || item.isDuplicate);

  return {
    items,
    totalTags: items.length,
    maxTags: rules.maxTags,
    isOverTagCount,
    hasInvalidTags
  };
}
