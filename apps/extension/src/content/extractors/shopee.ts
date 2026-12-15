import type { ExtractedListingContext, ExtractedReviewContext } from '../types.js';
import {
  findFirstScopedContainer,
  parseStarRating,
  readFirstValue,
  readValueByLabel,
  type QueryableNode
} from './dom-utils.js';

export const SHOPEE_TITLE_SELECTORS = [
  '[data-testid="product-name-input"] .eds-input__inner',
  '[data-testid="product-name-input"] .shopee-input__inner',
  '[data-testid="product-name-input"] input',
  'input.eds-input__inner[placeholder*="Nama Produk" i]',
  'input.shopee-input__inner[placeholder*="Nama Produk" i]',
  'input[placeholder*="Nama Produk" i]',
  'input[placeholder*="Product Name" i]',
  'textarea[placeholder*="Nama Produk" i]',
  'textarea[placeholder*="Product Name" i]',
  '.product-name-edit .eds-input__inner',
  '.product-name-edit .shopee-input__inner',
  '.product-edit-form input[type="text"]'
] as const;

export const SHOPEE_DESCRIPTION_SELECTORS = [
  '[data-testid="product-description-input"] textarea',
  '[data-testid="product-description-input"] [contenteditable="true"]',
  'textarea.eds-input__inner[placeholder*="Deskripsi" i]',
  'textarea.shopee-input__inner[placeholder*="Deskripsi" i]',
  'textarea[placeholder*="Deskripsi" i]',
  'textarea[placeholder*="Description" i]',
  '.product-description-edit .ProseMirror',
  '.product-description-edit .ql-editor',
  '.product-description-edit [contenteditable="true"]',
  '.ProseMirror',
  '.ql-editor'
] as const;

export const SHOPEE_CATEGORY_SELECTORS = [
  '.category-selector-text',
  '[data-testid="category-path"]',
  '.eds-cascader__label',
  '.shopee-cascader__label',
  '.product-category-text'
] as const;

const SHOPEE_TITLE_LABELS = [/nama produk/i, /product name/i, /^judul produk\b/i] as const;
const SHOPEE_DESCRIPTION_LABELS = [
  /deskripsi produk/i,
  /^deskripsi\b/i,
  /product description/i
] as const;
const SHOPEE_CATEGORY_LABELS = [/^kategori\b/i, /kategori produk/i, /^category\b/i] as const;

export function extractShopeeListing(
  root: QueryableNode = document
): ExtractedListingContext | null {
  const title =
    readFirstValue(root, SHOPEE_TITLE_SELECTORS, 300) ||
    readValueByLabel(root, SHOPEE_TITLE_LABELS, 300, 'singleline');

  const description =
    readFirstValue(root, SHOPEE_DESCRIPTION_SELECTORS, 4000) ||
    readValueByLabel(root, SHOPEE_DESCRIPTION_LABELS, 4000, 'multiline') ||
    readFirstValue(root, ['[contenteditable="true"]'], 4000);

  const categoryHint =
    readFirstValue(root, SHOPEE_CATEGORY_SELECTORS, 160) ||
    readValueByLabel(root, SHOPEE_CATEGORY_LABELS, 160, 'singleline');

  if (!title && !description) {
    return null;
  }

  return {
    platform: 'shopee',
    title,
    description,
    tags: [],
    categoryHint
  };
}

export function extractShopeeReview(
  root: QueryableNode = document
): ExtractedReviewContext | null {
  const reviewCard = findFirstScopedContainer(root, [
    '.rating-reply-item',
    '[data-testid="review-card"]',
    '.shopee-seller-review-item',
    '.review-item'
  ]);

  const reviewText =
    readFirstValue(
      reviewCard,
      [
        '.review-comment-text',
        '.rating-reply-item__comment',
        '[data-testid="buyer-review-comment"]',
        '.shopee-seller-review-content',
        '.buyer-review-content'
      ],
      2000
    ) ||
    readFirstValue(
      root,
      [
        '.review-comment-text',
        '.rating-reply-item__comment',
        '[data-testid="buyer-review-comment"]',
        '.shopee-seller-review-content'
      ],
      2000
    );

  if (!reviewText) return null;

  const rating = parseStarRating(reviewCard, {
    valueSelectors: [
      '[data-rating]',
      '[data-stars]',
      '[aria-label*="bintang" i]',
      '[aria-label*="star" i]'
    ],
    filledStarSelectors: [
      '.eds-icon--star-filled',
      '.shopee-icon--star-filled',
      '.review-star--active',
      '[data-testid="star-filled"]',
      '.star-filled'
    ],
    defaultRating: 5
  });

  const buyerName =
    readFirstValue(
      reviewCard,
      ['.rating-reply-item__buyer-name', '[data-testid="buyer-username"]', '.buyer-username'],
      80
    ) ||
    readFirstValue(
      root,
      ['.rating-reply-item__buyer-name', '[data-testid="buyer-username"]'],
      80
    );

  const productTitle =
    readFirstValue(
      reviewCard,
      [
        '.rating-reply-item__product-name',
        '[data-testid="review-product-title"]',
        '.review-product-name'
      ],
      260
    ) ||
    readFirstValue(
      root,
      ['.rating-reply-item__product-name', '[data-testid="review-product-title"]'],
      260
    );

  return {
    platform: 'shopee',
    rating,
    reviewText,
    buyerName,
    productTitle
  };
}
