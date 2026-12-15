import type { MvpPlatformId } from '@sellpilot/shared';

export interface ExtractedListingContext {
  platform: MvpPlatformId;
  title: string;
  description: string;
  tags: string[];
  categoryHint: string;
}

export interface ExtractedReviewContext {
  platform: MvpPlatformId;
  rating: number;
  reviewText: string;
  buyerName: string;
  productTitle: string;
}

export interface PageExtractionResponse {
  ok: boolean;
  platform: MvpPlatformId | null;
  pageUrl: string;
  listing: ExtractedListingContext | null;
  review: ExtractedReviewContext | null;
  hint?: string;
}

export interface ExtractPageContextMessage {
  type: 'SELLPILOT_EXTRACT_PAGE_CONTEXT';
}
