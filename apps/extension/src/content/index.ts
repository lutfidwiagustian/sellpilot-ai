/**
 * STRICT USER-INITIATED CONTENT SCRIPT (PRD F-01 & project-rules.md Section 2)
 *
 * This script performs ZERO background DOM scanning, ZERO MutationObservers,
 * and ZERO network calls on page load. It remains completely inert until the user
 * clicks "Read Active Tab" inside the SellPilot AI Side Panel.
 */

import { detectPlatformFromUrl } from '@sellpilot/shared';
import type { ExtractPageContextMessage, PageExtractionResponse } from './types.js';
import { extractEtsyListing, extractEtsyReview } from './extractors/etsy.js';
import { extractShopeeListing, extractShopeeReview } from './extractors/shopee.js';

function handleUserInitiatedExtraction(): PageExtractionResponse {
  const pageUrl = window.location.href;
  const detected = detectPlatformFromUrl(pageUrl);

  if (detected === 'etsy') {
    const listing = extractEtsyListing();
    const review = extractEtsyReview();
    return {
      ok: Boolean(listing || review),
      platform: 'etsy',
      pageUrl,
      listing,
      review,
      hint:
        listing || review
          ? undefined
          : 'Open an Etsy listing editor, product page, or buyer review card, or enter details manually.'
    };
  }

  if (detected === 'shopee') {
    const listing = extractShopeeListing();
    const review = extractShopeeReview();
    return {
      ok: Boolean(listing || review),
      platform: 'shopee',
      pageUrl,
      listing,
      review,
      hint:
        listing || review
          ? undefined
          : 'Buka halaman Tambah/Ubah Produk atau Penilaian Toko di Shopee Seller Centre, atau isi manual.'
    };
  }

  return {
    ok: false,
    platform: null,
    pageUrl,
    listing: null,
    review: null,
    hint: 'Open Etsy Seller Dashboard or Shopee Seller Centre to extract page fields automatically.'
  };
}

chrome.runtime.onMessage.addListener(
  (
    message: unknown,
    _sender: chrome.runtime.MessageSender,
    sendResponse: (response: PageExtractionResponse) => void
  ) => {
    const typed = message as Partial<ExtractPageContextMessage> | null;
    if (typed?.type === 'SELLPILOT_EXTRACT_PAGE_CONTEXT') {
      sendResponse(handleUserInitiatedExtraction());
      return false;
    }
    return false;
  }
);
