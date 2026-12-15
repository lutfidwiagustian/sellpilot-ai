import type { ExtractedListingContext, ExtractedReviewContext } from '../types.js';
import {
  findFieldContainerByLabel,
  findFirstScopedContainer,
  parseStarRating,
  readElementValue,
  readFirstValue,
  readTagList,
  readValueByLabel,
  type QueryableNode
} from './dom-utils.js';

export const ETSY_TITLE_SELECTORS = [
  'input[name="title"]',
  'textarea[name="title"]',
  '#listing-edit-title input',
  '#listing-edit-title textarea',
  '#title-input',
  '[data-testid="listing-title-input"] input',
  '[data-testid="listing-title-input"] textarea',
  '[data-field="title"] input',
  '[data-field="title"] textarea',
  '[data-field="title"] [contenteditable="true"]',
  'h1[data-buy-box-listing-title]',
  '[data-buy-box-listing-title]',
  '[data-listing-page-title]'
] as const;

export const ETSY_DESCRIPTION_SELECTORS = [
  'textarea[name="description"]',
  '#description-text-area-input',
  '[data-testid="listing-description-input"] textarea',
  '[data-field="description"] textarea',
  '[data-field="description"] [contenteditable="true"]',
  '[data-testid="listing-description-editor"] [contenteditable="true"]',
  '#listing-page-description-content',
  '[data-product-details-description-text-content]',
  '[data-id="description-text"]'
] as const;

export const ETSY_TAG_SELECTORS = [
  '[data-field="tags"] .wt-tag',
  '#tags-element .wt-tag',
  '[data-testid="listing-tags"] .wt-tag',
  '[data-selector="listing-tag"]',
  '[data-tag-chip]',
  'ul[data-region="tags"] li a',
  '[data-appears-component-name="listing_tags"] a'
] as const;

export const ETSY_CATEGORY_SELECTORS = [
  '[data-field="taxonomy_id"] .wt-text-body-01',
  '[data-testid="taxonomy-path"]',
  '[data-action="breadcrumb-item"]',
  '[data-Action="breadcrumb-item"]',
  'nav[aria-label*="Breadcrumb" i] li'
] as const;

const ETSY_TITLE_LABELS = [/^title\b/i, /\blisting title\b/i, /\bitem title\b/i] as const;
const ETSY_DESCRIPTION_LABELS = [
  /^description\b/i,
  /\blisting description\b/i,
  /\babout this listing\b/i
] as const;
const ETSY_TAGS_LABELS = [/^tags\b/i, /\blisting tags\b/i] as const;
const ETSY_CATEGORY_LABELS = [/^category\b/i, /\blisting category\b/i] as const;

export function extractEtsyTags(root: QueryableNode = document): string[] {
  const directTags = readTagList(root, ETSY_TAG_SELECTORS, 35, 15);
  if (directTags.length > 0) return directTags;

  const labeledContainer = findFieldContainerByLabel(root, ETSY_TAGS_LABELS);
  if (labeledContainer) {
    const chipTags = readTagList(
      labeledContainer,
      ['.wt-tag', '[data-tag]', '[data-tag-chip]', '.tag-chip', 'li'],
      35,
      15
    );
    if (chipTags.length > 0) return chipTags;

    const tagInput = labeledContainer.querySelector('input');
    if (tagInput) {
      const rawCsv = readElementValue(tagInput, 400);
      if (rawCsv.includes(',')) {
        const parsed = rawCsv
          .split(',')
          .map((item) => item.trim())
          .filter((item) => item.length > 0 && item.length <= 35);
        return Array.from(new Set(parsed)).slice(0, 15);
      }
    }
  }

  return [];
}

export function extractEtsyListing(root: QueryableNode = document): ExtractedListingContext | null {
  const title =
    readFirstValue(root, ETSY_TITLE_SELECTORS, 300) ||
    readValueByLabel(root, ETSY_TITLE_LABELS, 300, 'singleline');

  const description =
    readFirstValue(root, ETSY_DESCRIPTION_SELECTORS, 4000) ||
    readValueByLabel(root, ETSY_DESCRIPTION_LABELS, 4000, 'multiline');

  const tags = extractEtsyTags(root);

  const categoryHint =
    readFirstValue(root, ETSY_CATEGORY_SELECTORS, 160) ||
    readValueByLabel(root, ETSY_CATEGORY_LABELS, 160, 'singleline');

  if (!title && !description && tags.length === 0) {
    return null;
  }

  return {
    platform: 'etsy',
    title,
    description,
    tags,
    categoryHint
  };
}

export function extractEtsyReview(root: QueryableNode = document): ExtractedReviewContext | null {
  const reviewCard = findFirstScopedContainer(root, [
    '[data-review-region]',
    '[data-testid="review-card"]',
    '.review-card',
    '[data-appears-component-name*="review"]'
  ]);

  const reviewText =
    readFirstValue(
      reviewCard,
      [
        '[data-review-text]',
        '[data-review-body]',
        '[data-testid="review-comment"]',
        '[id^="review-preview-toggle"]',
        '.wt-text-body-01.wt-break-word',
        '.review-text'
      ],
      2000
    ) ||
    readFirstValue(
      root,
      [
        '[data-review-region] [data-review-text]',
        '.review-card [data-review-body]',
        '[data-testid="review-comment"]',
        '[id^="review-preview-toggle"]'
      ],
      2000
    );

  if (!reviewText) return null;

  const rating = parseStarRating(reviewCard, {
    valueSelectors: [
      'input[name="rating"]',
      '[data-stars]',
      '[data-rating]',
      '[aria-label*="out of 5 stars" i]',
      '[aria-label*="stars" i]'
    ],
    filledStarSelectors: [
      '.wt-icon--star-filled',
      '[data-star-filled="true"]',
      '[data-testid="star-filled"]'
    ],
    defaultRating: 5
  });

  const buyerName =
    readFirstValue(
      reviewCard,
      [
        '[data-reviewer-name]',
        '[data-testid="reviewer-name"]',
        '.wt-text-caption a',
        '.reviewer-name'
      ],
      80
    ) ||
    readFirstValue(
      root,
      ['[data-review-region] [data-reviewer-name]', '.review-card .wt-text-caption a'],
      80
    );

  const productTitle =
    readFirstValue(
      reviewCard,
      ['[data-listing-title]', '[data-testid="review-listing-title"]'],
      260
    ) ||
    readFirstValue(
      root,
      [
        '[data-review-region] [data-listing-title]',
        'h1[data-buy-box-listing-title]',
        '[data-buy-box-listing-title]'
      ],
      260
    );

  return {
    platform: 'etsy',
    rating,
    reviewText,
    buyerName,
    productTitle
  };
}
