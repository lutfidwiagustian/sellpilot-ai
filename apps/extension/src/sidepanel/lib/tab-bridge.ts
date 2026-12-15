import { detectPlatformFromUrl } from '@sellpilot/shared';
import type { PageExtractionResponse } from '../../content/types.js';

/**
 * Sends a user-initiated extraction message to the currently active browser tab.
 * Uses only the least-privilege `activeTab` permission.
 */
export async function requestActiveTabContext(): Promise<PageExtractionResponse> {
  if (typeof chrome === 'undefined' || !chrome.tabs?.query) {
    return {
      ok: false,
      platform: null,
      pageUrl: window.location.href,
      listing: null,
      review: null,
      hint: 'Preview mode active. Paste a product title or buyer review below to test SellPilot AI.'
    };
  }

  const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
  const activeTab = tabs[0];
  const tabUrl = activeTab?.url ?? '';
  const detected = detectPlatformFromUrl(tabUrl);

  if (!activeTab?.id) {
    return {
      ok: false,
      platform: null,
      pageUrl: tabUrl,
      listing: null,
      review: null,
      hint: 'No active tab detected. Open Etsy or Shopee Seller Centre and click Read Active Tab.'
    };
  }

  if (detected !== 'etsy' && detected !== 'shopee') {
    return {
      ok: false,
      platform: null,
      pageUrl: tabUrl,
      listing: null,
      review: null,
      hint: 'Active tab is not an Etsy or Shopee Seller Centre page. You can still enter fields manually below.'
    };
  }

  try {
    const response = (await chrome.tabs.sendMessage(activeTab.id, {
      type: 'SELLPILOT_EXTRACT_PAGE_CONTEXT'
    })) as PageExtractionResponse | undefined;

    if (!response) {
      return {
        ok: false,
        platform: detected,
        pageUrl: tabUrl,
        listing: null,
        review: null,
        hint: 'Refresh your marketplace tab once after installing the extension, or paste text manually.'
      };
    }

    return response;
  } catch {
    return {
      ok: false,
      platform: detected,
      pageUrl: tabUrl,
      listing: null,
      review: null,
      hint: 'Refresh your marketplace tab once to connect the reader, or paste text manually.'
    };
  }
}
