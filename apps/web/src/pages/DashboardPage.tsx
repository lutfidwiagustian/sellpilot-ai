import { useCallback, useEffect, useState } from 'react';
import {
  AI_MODELS,
  LANGUAGE_OPTIONS,
  PLAN_CATALOG,
  PLATFORM_RULES,
  QUOTA_LIMITS,
  REPLY_TONES,
  evaluateTags,
  evaluateTitleLength,
  isPaidProPlan,
  sanitizeDomText,
  type ActorTier,
  type BrandProfile,
  type CheckoutSessionResponse,
  type LanguagePreference,
  type MvpPlatformId,
  type QuotaSnapshot,
  type ReplyTone,
  type ReviewReplyResult,
  type SeoStructuredDescription
} from '@sellpilot/shared';
import {
  WebApiError,
  cancelSubscription,
  createDodoCheckout,
  createMidtransCheckout,
  fetchBrandProfile,
  fetchQuotaSnapshot,
  getApiBaseUrl,
  getDefaultApiBaseUrl,
  getOrCreateWebDeviceId,
  loginWithEmail,
  requestEmailOtp,
  saveBrandProfile,
  setApiBaseUrl,
  signOutWebSession,
  streamReviewReply,
  streamSeoOptimize
} from '../lib/web-api.js';

interface DashboardPageProps {
  onNavigate?: (path: string) => void;
}

const OFFLINE_PREVIEW_QUOTA: QuotaSnapshot = {
  authenticated: false,
  email: null,
  tier: 'anonymous',
  status: 'active',
  quotaLimit: QUOTA_LIMITS.ANONYMOUS_TRIAL_TOTAL,
  quotaUsed: 0,
  quotaRemaining: QUOTA_LIMITS.ANONYMOUS_TRIAL_TOTAL,
  cycleResetAt: null,
  supportsProModel: false,
  supportsBrandVoice: false
};

const EMPTY_BRAND_PROFILE: BrandProfile = {
  shopName: '',
  tonePreference: 'friendly',
  returnPolicySummary: '',
  customInstructions: ''
};

function formatTierLabel(tier: ActorTier): string {
  switch (tier) {
    case 'anonymous':
      return 'Anonymous Trial 5';
    case 'free':
      return 'Free 20/mo';
    case 'pro_idr':
      return 'Pro IDR';
    case 'pro_usd':
      return 'Pro USD';
    case 'shop_usd':
      return 'Shop USD';
  }
}

function formatResetDate(iso: string | null, tier: ActorTier): string {
  if (!iso) {
    return tier === 'anonymous' ? 'One-time 5 trial actions (no login)' : '—';
  }
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

function formatFullDescription(desc: SeoStructuredDescription): string {
  const bulletsText = desc.bullets.map((b) => `• ${b}`).join('\n');
  const parts = [desc.hook, bulletsText];
  if (desc.closingNote && desc.closingNote.trim()) {
    parts.push(desc.closingNote.trim());
  }
  return parts.join('\n\n');
}

interface EditableTitleOption {
  angle: string;
  title: string;
}

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  // Billing return detection (?billing=success)
  const [showBillingBanner, setShowBillingBanner] = useState<boolean>(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('billing') === 'success';
  });
  const [billingSyncMessage, setBillingSyncMessage] = useState<string | null>(null);

  // API Endpoint configuration & health state
  const [apiUrlInput, setApiUrlInput] = useState<string>(() => getApiBaseUrl());
  const [showApiConfig, setShowApiConfig] = useState<boolean>(false);
  const [connectionError, setConnectionError] = useState<string | null>(null);

  // Quota & Auth state
  const [quota, setQuota] = useState<QuotaSnapshot>(OFFLINE_PREVIEW_QUOTA);
  const [isQuotaLoading, setIsQuotaLoading] = useState<boolean>(true);
  const [emailInput, setEmailInput] = useState<string>('');
  const [countryInput, setCountryInput] = useState<string>('ID');
  const [otpSent, setOtpSent] = useState<boolean>(false);
  const [otpInput, setOtpInput] = useState<string>('');
  const [otpDevPreview, setOtpDevPreview] = useState<string | null>(null);
  const [isAuthSubmitting, setIsAuthSubmitting] = useState<boolean>(false);
  const [accountNotice, setAccountNotice] = useState<{
    kind: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  // Checkout & Cancel state
  const [busyPlanAction, setBusyPlanAction] = useState<
    'pro_idr' | 'pro_usd' | 'shop_usd' | 'cancel' | null
  >(null);
  const [activeCheckout, setActiveCheckout] = useState<CheckoutSessionResponse | null>(null);

  // Brand Voice Memory state (Pro)
  const [brandProfile, setBrandProfile] = useState<BrandProfile>(EMPTY_BRAND_PROFILE);
  const [isBrandLoading, setIsBrandLoading] = useState<boolean>(false);
  const [isBrandSaving, setIsBrandSaving] = useState<boolean>(false);
  const [brandMessage, setBrandMessage] = useState<{
    kind: 'success' | 'error';
    text: string;
  } | null>(null);

  // Copilot Workspace Tabs & Common settings
  const [activeTab, setActiveTab] = useState<'seo' | 'reply'>('seo');
  const [preferProModel, setPreferProModel] = useState<boolean>(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // SEO Optimizer state
  const [seoPlatform, setSeoPlatform] = useState<MvpPlatformId>('etsy');
  const [seoLanguage, setSeoLanguage] = useState<LanguagePreference>('auto');
  const [seoTitleInput, setSeoTitleInput] = useState<string>(
    'Handmade Ceramic Pour Over Coffee Dripper, Speckled Stoneware Slow Barista Filter Cone'
  );
  const [seoTagsInput, setSeoTagsInput] = useState<string>(
    'pour over coffee, ceramic dripper, handmade coffee gift, stoneware filter'
  );
  const [seoDescriptionInput, setSeoDescriptionInput] = useState<string>(
    'Wheel-thrown stoneware pour over coffee cone fits standard V60 #2 paper filters. Food-safe matte glaze, dishwasher safe, retains heat for balanced extraction.'
  );
  const [isSeoStreaming, setIsSeoStreaming] = useState<boolean>(false);
  const [seoStreamChars, setSeoStreamChars] = useState<number>(0);
  const [seoModelUsed, setSeoModelUsed] = useState<string | null>(null);
  const [seoError, setSeoError] = useState<string | null>(null);
  const [seoTitlesResult, setSeoTitlesResult] = useState<EditableTitleOption[] | null>(null);
  const [seoTagsResult, setSeoTagsResult] = useState<string[] | null>(null);
  const [seoDescResult, setSeoDescResult] = useState<SeoStructuredDescription | null>(null);

  // Review Reply state
  const [replyPlatform, setReplyPlatform] = useState<MvpPlatformId>('shopee');
  const [replyRating, setReplyRating] = useState<number>(2);
  const [replyTone, setReplyTone] = useState<ReplyTone>('empathetic');
  const [replyLanguage, setReplyLanguage] = useState<LanguagePreference>('auto');
  const [replyProductTitle, setReplyProductTitle] = useState<string>(
    'Tumbler Stainless Vacuum Flask 500ml Tahan Panas Dingin'
  );
  const [replyBuyerName, setReplyBuyerName] = useState<string>('');
  const [replyReviewText, setReplyReviewText] = useState<string>(
    'Pengiriman agak lama dan kardus luarnya penyok dikit waktu sampai, padahal mau buat kado teman.'
  );
  const [isReplyStreaming, setIsReplyStreaming] = useState<boolean>(false);
  const [replyStreamChars, setReplyStreamChars] = useState<number>(0);
  const [replyModelUsed, setReplyModelUsed] = useState<string | null>(null);
  const [replyError, setReplyError] = useState<string | null>(null);
  const [replyResult, setReplyResult] = useState<ReviewReplyResult | null>(null);

  const loadBrandVoiceIfEligible = useCallback(async (snapshot: QuotaSnapshot) => {
    if (!snapshot.authenticated || !isPaidProPlan(snapshot.tier)) {
      setBrandProfile(EMPTY_BRAND_PROFILE);
      return;
    }
    setIsBrandLoading(true);
    try {
      const profile = await fetchBrandProfile();
      setBrandProfile(profile);
    } catch {
      // Keep existing form state if brand profile fetch fails
    } finally {
      setIsBrandLoading(false);
    }
  }, []);

  const refreshAccountStatus = useCallback(
    async (fromBillingBanner = false) => {
      setIsQuotaLoading(true);
      setConnectionError(null);
      try {
        const snapshot = await fetchQuotaSnapshot();
        setQuota(snapshot);
        if (snapshot.supportsProModel) {
          setPreferProModel(true);
        } else {
          setPreferProModel(false);
        }
        await loadBrandVoiceIfEligible(snapshot);
        if (fromBillingBanner) {
          setBillingSyncMessage(
            `Account status synced (${formatTierLabel(snapshot.tier)} · ${snapshot.quotaRemaining} actions remaining).`
          );
        }
      } catch (err) {
        if (err instanceof WebApiError && err.isNetworkError) {
          setConnectionError(err.message);
          if (fromBillingBanner) {
            setBillingSyncMessage('Could not reach API server to refresh status yet.');
          }
        } else {
          const msg = err instanceof Error ? err.message : 'Failed to load quota snapshot.';
          setAccountNotice({ kind: 'error', text: msg });
        }
      } finally {
        setIsQuotaLoading(false);
      }
    },
    [loadBrandVoiceIfEligible]
  );

  useEffect(() => {
    getOrCreateWebDeviceId();
    void refreshAccountStatus(false);
  }, [refreshAccountStatus]);

  useEffect(() => {
    function syncQueryBanner() {
      const params = new URLSearchParams(window.location.search);
      setShowBillingBanner(params.get('billing') === 'success');
    }
    window.addEventListener('popstate', syncQueryBanner);
    return () => window.removeEventListener('popstate', syncQueryBanner);
  }, []);

  function dismissBillingBanner() {
    setShowBillingBanner(false);
    setBillingSyncMessage(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('billing');
    window.history.replaceState({}, '', `${url.pathname}${url.search}`);
  }

  async function handleCopy(text: string, id: string) {
    if (!text) return;
    await navigator.clipboard.writeText(text).catch(() => undefined);
    setCopiedId(id);
    window.setTimeout(() => {
      setCopiedId((prev) => (prev === id ? null : prev));
    }, 1500);
  }

  function handleSaveApiUrl(e: React.FormEvent) {
    e.preventDefault();
    const saved = setApiBaseUrl(apiUrlInput);
    setApiUrlInput(saved);
    setShowApiConfig(false);
    void refreshAccountStatus(false);
  }

  function handleResetApiUrl() {
    const def = getDefaultApiBaseUrl();
    setApiBaseUrl(def);
    setApiUrlInput(def);
    void refreshAccountStatus(false);
  }

  async function handleRequestOtpCode(e: React.FormEvent) {
    e.preventDefault();
    const trimmedEmail = emailInput.trim().toLowerCase();
    if (!trimmedEmail) return;

    setIsAuthSubmitting(true);
    setAccountNotice(null);
    setConnectionError(null);

    try {
      const res = await requestEmailOtp({ email: trimmedEmail });
      setOtpSent(true);
      if (res.delivery === 'dev_preview' && res.devPreviewCode) {
        setOtpDevPreview(res.devPreviewCode);
        setOtpInput(res.devPreviewCode);
      } else {
        setOtpDevPreview(null);
        setOtpInput('');
      }
    } catch (err) {
      if (err instanceof WebApiError && err.isNetworkError) {
        setConnectionError(err.message);
      } else {
        setAccountNotice({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Unable to send OTP code.'
        });
      }
    } finally {
      setIsAuthSubmitting(false);
    }
  }

  async function handleEmailSignIn(e: React.FormEvent) {
    e.preventDefault();
    const trimmedEmail = emailInput.trim().toLowerCase();
    const trimmedOtp = otpInput.trim();
    if (!trimmedEmail || !trimmedOtp) return;

    setIsAuthSubmitting(true);
    setAccountNotice(null);
    setConnectionError(null);

    try {
      const res = await loginWithEmail({
        email: trimmedEmail,
        verificationCode: trimmedOtp,
        countryCode: countryInput
      });
      setQuota(res.quota);
      setEmailInput('');
      setOtpSent(false);
      setOtpInput('');
      setOtpDevPreview(null);
      setAccountNotice({
        kind: 'success',
        text: `Signed in as ${res.user.email}. Unlocked ${res.quota.quotaLimit} actions/month (${formatTierLabel(res.quota.tier)}).`
      });
      await loadBrandVoiceIfEligible(res.quota);
    } catch (err) {
      if (err instanceof WebApiError && err.isNetworkError) {
        setConnectionError(err.message);
      } else {
        setAccountNotice({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Sign-in failed.'
        });
      }
    } finally {
      setIsAuthSubmitting(false);
    }
  }

  function handleSignOut() {
    signOutWebSession();
    setActiveCheckout(null);
    setBrandProfile(EMPTY_BRAND_PROFILE);
    setAccountNotice({
      kind: 'info',
      text: 'Signed out of email session. Switched back to local anonymous trial quota.'
    });
    void refreshAccountStatus(false);
  }

  async function handleStartCheckout(plan: 'pro_idr' | 'pro_usd' | 'shop_usd') {
    if (!quota.authenticated) {
      setAccountNotice({
        kind: 'info',
        text: 'Sign in with your email first so your upgraded Pro plan links to your seller account.'
      });
      return;
    }

    setBusyPlanAction(plan);
    setAccountNotice(null);
    setConnectionError(null);

    try {
      const returnUrl = `${window.location.origin}/dashboard?billing=success`;
      const session =
        plan === 'pro_idr'
          ? await createMidtransCheckout({ plan: 'pro_idr', returnUrl })
          : await createDodoCheckout({ plan, returnUrl });
      setActiveCheckout(session);
      setAccountNotice({
        kind: 'success',
        text: `Checkout session ready (${PLAN_CATALOG[plan].name} — ${PLAN_CATALOG[plan].priceDisplay}). Open the checkout link below to complete payment.`
      });
    } catch (err) {
      if (err instanceof WebApiError && err.isNetworkError) {
        setConnectionError(err.message);
      } else {
        setAccountNotice({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Unable to start checkout session.'
        });
      }
    } finally {
      setBusyPlanAction(null);
    }
  }

  async function handleOneClickCancel() {
    setBusyPlanAction('cancel');
    setAccountNotice(null);
    setConnectionError(null);

    try {
      const res = await cancelSubscription({
        reason: 'User initiated 1-click cancellation from Web Dashboard'
      });
      const untilNote = res.accessValidUntil
        ? ` Active Pro access continues until ${formatResetDate(res.accessValidUntil, quota.tier)}.`
        : '';
      setAccountNotice({
        kind: 'success',
        text: `${res.message}${untilNote}`
      });
      await refreshAccountStatus(false);
    } catch (err) {
      if (err instanceof WebApiError && err.isNetworkError) {
        setConnectionError(err.message);
      } else {
        setAccountNotice({
          kind: 'error',
          text:
            err instanceof Error
              ? err.message
              : 'Could not process subscription cancellation right now.'
        });
      }
    } finally {
      setBusyPlanAction(null);
    }
  }

  async function handleSaveBrandVoice(e: React.FormEvent) {
    e.preventDefault();
    if (!isPaidProPlan(quota.tier)) return;

    setIsBrandSaving(true);
    setBrandMessage(null);
    setConnectionError(null);

    try {
      const res = await saveBrandProfile({
        shopName: sanitizeDomText(brandProfile.shopName, 100),
        tonePreference: brandProfile.tonePreference,
        returnPolicySummary: sanitizeDomText(brandProfile.returnPolicySummary, 500),
        customInstructions: sanitizeDomText(brandProfile.customInstructions, 500)
      });
      setBrandProfile(res.profile);
      setBrandMessage({
        kind: 'success',
        text: 'Brand Voice Memory saved to Cloudflare D1. All future SEO & reply outputs will follow your store voice.'
      });
    } catch (err) {
      if (err instanceof WebApiError && err.isNetworkError) {
        setConnectionError(err.message);
      } else {
        setBrandMessage({
          kind: 'error',
          text: err instanceof Error ? err.message : 'Failed to save Brand Voice profile.'
        });
      }
    } finally {
      setIsBrandSaving(false);
    }
  }

  function loadSeoPreset(nextPlatform: MvpPlatformId) {
    setSeoPlatform(nextPlatform);
    setSeoError(null);
    if (nextPlatform === 'shopee') {
      setSeoTitleInput(
        'Kemeja Linen Pria Lengan Pendek Casual Adem Oversize Polos Warna Earth Tone'
      );
      setSeoTagsInput(
        'kemeja linen pria, kemeja lengan pendek, baju santai pria, kemeja earth tone'
      );
      setSeoDescriptionInput(
        'Bahan katun linen premium tidak menerawang, jahitan rapi kualitas butik, tersedia ukuran M L XL XXL dengan panduan lingkar dada lengkap.'
      );
    } else {
      setSeoTitleInput(
        'Handmade Ceramic Pour Over Coffee Dripper, Speckled Stoneware Slow Barista Filter Cone'
      );
      setSeoTagsInput(
        'pour over coffee, ceramic dripper, handmade coffee gift, stoneware filter'
      );
      setSeoDescriptionInput(
        'Wheel-thrown stoneware pour over coffee cone fits standard V60 #2 paper filters. Food-safe matte glaze, dishwasher safe, retains heat for balanced extraction.'
      );
    }
  }

  async function handleRunSeoOptimize(e: React.FormEvent) {
    e.preventDefault();
    const cleanedTitle = sanitizeDomText(seoTitleInput, 300);
    if (cleanedTitle.length < 2) {
      setSeoError('Enter a product title (at least 2 characters) to optimize.');
      return;
    }

    const parsedTags = seoTagsInput
      .split(/,|\n/)
      .map((t) => sanitizeDomText(t, 60))
      .filter(Boolean)
      .slice(0, 25);

    setIsSeoStreaming(true);
    setSeoStreamChars(0);
    setSeoError(null);
    setConnectionError(null);

    try {
      const done = await streamSeoOptimize(
        {
          platform: seoPlatform,
          title: cleanedTitle,
          description: sanitizeDomText(seoDescriptionInput, 4000),
          tags: parsedTags,
          language: seoLanguage,
          preferProModel: quota.supportsProModel ? preferProModel : false
        },
        {
          onMeta: (meta) => {
            setSeoModelUsed(meta.modelUsed);
          },
          onChunk: (chunk) => {
            setSeoStreamChars((prev) => prev + chunk.delta.length);
          }
        }
      );

      setSeoTitlesResult(
        done.result.titles.map((item) => ({
          angle: item.angle,
          title: item.title
        }))
      );
      setSeoTagsResult(done.result.tags);
      setSeoDescResult(done.result.description);
      setSeoModelUsed(done.modelUsed);
      setQuota(done.quota);
    } catch (err) {
      if (err instanceof WebApiError) {
        if (err.quota) {
          setQuota(err.quota);
        }
        if (err.isNetworkError) {
          setConnectionError(err.message);
          setSeoError(
            'API server is unreachable. Start the SellPilot Worker API or check the API URL setting above, then click Generate again.'
          );
        } else {
          setSeoError(err.message);
        }
      } else {
        setSeoError(err instanceof Error ? err.message : 'Unexpected SEO optimization error.');
      }
    } finally {
      setIsSeoStreaming(false);
    }
  }

  function loadReplySample(samplePlatform: MvpPlatformId, stars: 1 | 5) {
    setReplyPlatform(samplePlatform);
    setReplyRating(stars);
    setReplyTone(stars <= 2 ? 'empathetic' : 'friendly');
    setReplyError(null);

    if (samplePlatform === 'shopee' && stars === 1) {
      setReplyProductTitle('Tumbler Stainless Vacuum Flask 500ml Tahan Panas Dingin');
      setReplyReviewText(
        'Kecewa berat, barang datang tutupnya agak rembes pas diisi air panas dan pengiriman kurir telat 2 hari.'
      );
    } else if (samplePlatform === 'etsy' && stars === 1) {
      setReplyProductTitle('Personalized Brass Dog Tag, Hand Stamped Pet ID Collar Charm');
      setReplyReviewText(
        'The stamping looks slightly off-center compared to the listing photos and USPS took almost two weeks to deliver.'
      );
    } else {
      setReplyProductTitle('Handmade Ceramic Pour Over Coffee Dripper');
      setReplyReviewText(
        'Gorgeous glaze and heavy feel! Brewed my morning V60 cup with it immediately and packed super securely.'
      );
    }
  }

  async function handleRunReviewReply(e: React.FormEvent) {
    e.preventDefault();
    const cleanedReview = sanitizeDomText(replyReviewText, 2000);
    if (cleanedReview.length < 2) {
      setReplyError('Paste the buyer review text (at least 2 characters) to draft replies.');
      return;
    }

    setIsReplyStreaming(true);
    setReplyStreamChars(0);
    setReplyError(null);
    setConnectionError(null);

    try {
      const done = await streamReviewReply(
        {
          platform: replyPlatform,
          rating: replyRating,
          reviewText: cleanedReview,
          productTitle: replyProductTitle.trim()
            ? sanitizeDomText(replyProductTitle, 260)
            : undefined,
          buyerName: replyBuyerName.trim() ? sanitizeDomText(replyBuyerName, 80) : undefined,
          tone: replyTone,
          language: replyLanguage,
          preferProModel: quota.supportsProModel ? preferProModel : false
        },
        {
          onMeta: (meta) => {
            setReplyModelUsed(meta.modelUsed);
          },
          onChunk: (chunk) => {
            setReplyStreamChars((prev) => prev + chunk.delta.length);
          }
        }
      );

      setReplyResult(done.result);
      setReplyModelUsed(done.modelUsed);
      setQuota(done.quota);
    } catch (err) {
      if (err instanceof WebApiError) {
        if (err.quota) {
          setQuota(err.quota);
        }
        if (err.isNetworkError) {
          setConnectionError(err.message);
          setReplyError(
            'API server is unreachable. Start the SellPilot Worker API or check the API URL setting above, then click Draft Replies again.'
          );
        } else {
          setReplyError(err.message);
        }
      } else {
        setReplyError(err instanceof Error ? err.message : 'Unexpected review reply error.');
      }
    } finally {
      setIsReplyStreaming(false);
    }
  }

  const seoPlatformRules = PLATFORM_RULES[seoPlatform];
  const seoInputTitleEval = evaluateTitleLength(seoTitleInput, seoPlatform);
  const seoGeneratedTagsEval = seoTagsResult ? evaluateTags(seoTagsResult, seoPlatform) : null;
  const quotaPercent =
    quota.quotaLimit > 0
      ? Math.min(100, Math.round((quota.quotaRemaining / quota.quotaLimit) * 100))
      : 0;
  const isPaidPlan = isPaidProPlan(quota.tier);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:py-10">
      {/* Page Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <span className="inline-flex items-center gap-2 rounded border border-slate-300 bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-700">
            Companion Web Copilot · Quota &amp; Billing Dashboard
          </span>
          <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            SellPilot AI Web Copilot &amp; Account Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Copy-paste listing SEO &amp; buyer review workspace for any browser, synced with your
            quota, dual-currency billing, and Pro Brand Voice Memory.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowApiConfig((prev) => !prev)}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            API Endpoint
          </button>
          <button
            type="button"
            disabled={isQuotaLoading}
            onClick={() => void refreshAccountStatus(false)}
            className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-60"
          >
            {isQuotaLoading ? 'Syncing...' : 'Refresh Quota'}
          </button>
        </div>
      </div>

      {/* Optional API Base URL Bar */}
      {showApiConfig && (
        <form
          onSubmit={handleSaveApiUrl}
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-white p-3.5 text-xs"
        >
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <label htmlFor="api-base-url-input" className="font-semibold text-slate-800">
              Worker API Base URL:
            </label>
            <input
              id="api-base-url-input"
              type="url"
              required
              value={apiUrlInput}
              onChange={(e) => setApiUrlInput(e.target.value)}
              className="min-w-[240px] flex-1 rounded border border-slate-300 px-2.5 py-1.5 font-mono text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="rounded bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800"
            >
              Save &amp; Reconnect
            </button>
            <button
              type="button"
              onClick={handleResetApiUrl}
              className="rounded border border-slate-300 bg-white px-2.5 py-1.5 font-medium text-slate-700 hover:bg-slate-50"
            >
              Reset Default
            </button>
          </div>
        </form>
      )}

      {/* Billing Return Banner (?billing=success) */}
      {showBillingBanner && (
        <div
          role="status"
          className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-semibold">
                Payment Return Received — Thank you for upgrading SellPilot AI
              </p>
              <p className="mt-0.5 text-xs text-emerald-800">
                Your Pro entitlement activates automatically as soon as the verified payment webhook
                completes. Click Refresh Account Status to sync your updated monthly quota.
              </p>
              {billingSyncMessage && (
                <p className="mt-1.5 font-mono text-xs font-semibold text-emerald-950">
                  {billingSyncMessage}
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={isQuotaLoading}
                onClick={() => void refreshAccountStatus(true)}
                className="rounded-md bg-emerald-800 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-900 disabled:opacity-60"
              >
                {isQuotaLoading ? 'Refreshing...' : 'Refresh Account Status'}
              </button>
              <button
                type="button"
                onClick={dismissBillingBanner}
                className="rounded-md border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-medium text-emerald-900 hover:bg-emerald-100"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Friendly API Connection Notice when Worker is unreachable */}
      {connectionError && (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950"
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="max-w-2xl">
              <p className="text-sm font-semibold text-amber-950">
                API Server Currently Unreachable ({getApiBaseUrl()})
              </p>
              <p className="mt-1 leading-relaxed text-amber-900">
                {connectionError} You can still inspect the full workspace below, update the API
                Endpoint URL, or use our{' '}
                {onNavigate ? (
                  <button
                    type="button"
                    onClick={() => onNavigate('/tools/title-tag-checker')}
                    className="font-semibold underline"
                  >
                    offline Title &amp; Tag Length Checker
                  </button>
                ) : (
                  <a href="/tools/title-tag-checker" className="font-semibold underline">
                    offline Title &amp; Tag Length Checker
                  </a>
                )}{' '}
                at any time.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowApiConfig(true)}
                className="rounded border border-amber-400 bg-white px-3 py-1.5 font-semibold text-amber-950 hover:bg-amber-100"
              >
                Configure API URL
              </button>
              <button
                type="button"
                onClick={() => void refreshAccountStatus(false)}
                className="rounded bg-amber-900 px-3 py-1.5 font-semibold text-white hover:bg-amber-950"
              >
                Retry Connection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Two-Column Layout */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Left Column: Quota, Auth, Billing & Brand Voice (5 cols on lg) */}
        <div className="space-y-6 lg:col-span-5">
          {/* Quota & Plan Card */}
          <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  Current Plan &amp; Quota
                </span>
                <div className="mt-1 flex items-center gap-2">
                  <h2 className="text-lg font-bold text-slate-900">
                    {formatTierLabel(quota.tier)}
                  </h2>
                  <span
                    className={`rounded border px-2 py-0.5 text-[11px] font-semibold uppercase ${
                      quota.status === 'active'
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : quota.status === 'canceled'
                          ? 'border-amber-200 bg-amber-50 text-amber-800'
                          : 'border-rose-200 bg-rose-50 text-rose-800'
                    }`}
                  >
                    {quota.status}
                  </span>
                </div>
              </div>

              <div className="text-right">
                <div className="font-mono text-xl font-bold text-slate-900">
                  {quota.quotaRemaining}{' '}
                  <span className="text-xs font-normal text-slate-500">
                    / {quota.quotaLimit} left
                  </span>
                </div>
                <p className="text-[11px] text-slate-500">
                  {connectionError ? 'Offline preview' : `${quota.quotaUsed} used this cycle`}
                </p>
              </div>
            </div>

            {/* Quota Meter */}
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full transition-all ${
                  quota.quotaRemaining === 0
                    ? 'bg-rose-600'
                    : quotaPercent <= 25
                      ? 'bg-amber-500'
                      : 'bg-slate-900'
                }`}
                style={{ width: `${quotaPercent}%` }}
              />
            </div>

            <div className="mt-2.5 flex items-center justify-between text-xs text-slate-600">
              <span>Cycle reset:</span>
              <span className="font-medium text-slate-800">
                {formatResetDate(quota.cycleResetAt, quota.tier)}
              </span>
            </div>

            {/* Account Notice */}
            {accountNotice && (
              <div
                className={`mt-3.5 rounded border p-2.5 text-xs leading-relaxed ${
                  accountNotice.kind === 'success'
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                    : accountNotice.kind === 'error'
                      ? 'border-rose-200 bg-rose-50 text-rose-900'
                      : 'border-slate-200 bg-slate-50 text-slate-800'
                }`}
              >
                {accountNotice.text}
              </div>
            )}

            {/* Email Sign-In OR Signed-In Account Box */}
            <div className="mt-4 border-t border-slate-200 pt-4">
              {!quota.authenticated ? (
                <form onSubmit={otpSent ? handleEmailSignIn : handleRequestOtpCode} className="space-y-2.5">
                  <div>
                    <p className="text-xs font-semibold text-slate-900">
                      Unlock {QUOTA_LIMITS.FREE_LOGIN_MONTHLY} Free Actions / Month
                    </p>
                    <p className="text-[11px] text-slate-600">
                      Verify your seller email via 6-digit OTP to upgrade from 5 trial actions to 20
                      monthly actions and enable Pro checkout.
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="email"
                      required
                      disabled={otpSent}
                      placeholder="seller@yourshop.com"
                      value={emailInput}
                      onChange={(e) => setEmailInput(e.target.value)}
                      className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none disabled:bg-slate-100"
                    />
                    <select
                      aria-label="Country code"
                      value={countryInput}
                      onChange={(e) => setCountryInput(e.target.value)}
                      className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-slate-800 focus:border-slate-900 focus:outline-none"
                    >
                      <option value="ID">ID (IDR)</option>
                      <option value="US">US (USD)</option>
                      <option value="GB">GB (USD)</option>
                      <option value="AU">AU (USD)</option>
                      <option value="SG">SG (USD)</option>
                    </select>
                  </div>

                  {otpSent && (
                    <div>
                      <div className="flex items-center justify-between">
                        <label htmlFor="dash-otp" className="text-[11px] font-medium text-slate-700">
                          6-Digit OTP Code
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setOtpSent(false);
                            setOtpInput('');
                            setOtpDevPreview(null);
                          }}
                          className="text-[11px] font-medium text-slate-600 underline hover:text-slate-900"
                        >
                          Change email
                        </button>
                      </div>
                      <input
                        id="dash-otp"
                        type="text"
                        inputMode="numeric"
                        pattern="\d{6}"
                        maxLength={6}
                        required
                        value={otpInput}
                        onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, '').slice(0, 6))}
                        placeholder="123456"
                        className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 font-mono text-xs tracking-widest text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                      {otpDevPreview && (
                        <p className="mt-1 rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] text-emerald-800">
                          Local dev sandbox code: <strong>{otpDevPreview}</strong> (auto-filled)
                        </p>
                      )}
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isAuthSubmitting}
                    className="w-full rounded-md bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                  >
                    {isAuthSubmitting
                      ? otpSent
                        ? 'Verifying...'
                        : 'Sending Code...'
                      : otpSent
                        ? 'Verify Code & Unlock 20 Free Actions / Mo'
                        : 'Send 6-Digit Verification Code'}
                  </button>
                </form>
              ) : (
                <div className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                  <div className="min-w-0">
                    <span className="block text-[11px] text-slate-500">Signed in seller</span>
                    <span className="block truncate font-semibold text-slate-900">
                      {quota.email}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="shrink-0 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    Sign Out
                  </button>
                </div>
              )}
            </div>

            {/* Dual-Currency Upgrade Section */}
            <div className="mt-4 border-t border-slate-200 pt-4">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold text-slate-900">
                  Dual-Currency Pro Plans (IDR &amp; USD)
                </h3>
                <span className="text-[11px] font-medium text-emerald-800">
                  Gemini 3.1 Flash-Lite + Brand Voice
                </span>
              </div>
              <p className="mt-1 text-[11px] text-slate-600">
                Batal 1-klik kapan saja, tanpa perpanjangan diam-diam. Zero hidden annual lock-in.
              </p>

              <div className="mt-3 space-y-2">
                <button
                  type="button"
                  disabled={busyPlanAction !== null}
                  onClick={() => void handleStartCheckout('pro_idr')}
                  className="flex w-full items-center justify-between rounded-md border border-slate-900 bg-slate-900 px-3.5 py-2 text-left text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  <span>
                    Upgrade Pro IDR — {PLAN_CATALOG.pro_idr.priceDisplay}/bln
                    <span className="block text-[11px] font-normal text-slate-300">
                      500 aksi/bln · Midtrans QRIS / VA / GoPay
                    </span>
                  </span>
                  <span className="rounded bg-white/15 px-2 py-0.5 text-[11px]">
                    {busyPlanAction === 'pro_idr' ? 'Creating...' : 'IDR Checkout'}
                  </span>
                </button>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={busyPlanAction !== null}
                    onClick={() => void handleStartCheckout('pro_usd')}
                    className="rounded-md border border-slate-300 bg-white px-3 py-2 text-left text-xs font-semibold text-slate-900 hover:bg-slate-50 disabled:opacity-60"
                  >
                    <span>Pro USD — {PLAN_CATALOG.pro_usd.priceDisplay}/mo</span>
                    <span className="mt-0.5 block text-[11px] font-normal text-slate-600">
                      {busyPlanAction === 'pro_usd'
                        ? 'Creating...'
                        : '500 actions · Dodo'}
                    </span>
                  </button>

                  <button
                    type="button"
                    disabled={busyPlanAction !== null}
                    onClick={() => void handleStartCheckout('shop_usd')}
                    className="rounded-md border border-slate-300 bg-white px-3 py-2 text-left text-xs font-semibold text-slate-900 hover:bg-slate-50 disabled:opacity-60"
                  >
                    <span>Shop USD — {PLAN_CATALOG.shop_usd.priceDisplay}/mo</span>
                    <span className="mt-0.5 block text-[11px] font-normal text-slate-600">
                      {busyPlanAction === 'shop_usd'
                        ? 'Creating...'
                        : '2,000 actions · Dodo'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Active Checkout Session Box */}
              {activeCheckout && (
                <div className="mt-3 rounded-md border border-emerald-300 bg-emerald-50 p-3 text-xs text-emerald-950">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">
                      {activeCheckout.provider === 'midtrans'
                        ? 'Midtrans Snap Session'
                        : 'Dodo Payments Checkout'}
                    </span>
                    <span className="font-mono text-[11px] text-emerald-800">
                      {activeCheckout.orderId}
                    </span>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center gap-2">
                    <a
                      href={activeCheckout.checkoutUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="rounded bg-emerald-800 px-3 py-1.5 font-semibold text-white hover:bg-emerald-900"
                    >
                      Open Secure Checkout ↗
                    </a>
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopy(activeCheckout.checkoutUrl, 'checkout-url')
                      }
                      className="rounded border border-emerald-300 bg-white px-2.5 py-1.5 font-medium text-emerald-900 hover:bg-emerald-100"
                    >
                      {copiedId === 'checkout-url' ? 'Copied' : 'Copy Link'}
                    </button>
                  </div>
                </div>
              )}

              {/* 1-Click Cancel Subscription (Active Paid Plan) */}
              {isPaidPlan && quota.status === 'active' && (
                <div className="mt-4 border-t border-slate-200 pt-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-xs font-semibold text-slate-800">
                        Active Paid Subscription
                      </p>
                      <p className="text-[11px] text-slate-500">
                        Cancel in 1 click anytime. You keep remaining cycle quota.
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={busyPlanAction !== null}
                      onClick={() => void handleOneClickCancel()}
                      className="shrink-0 rounded-md border border-rose-300 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-100 disabled:opacity-60"
                    >
                      {busyPlanAction === 'cancel'
                        ? 'Canceling...'
                        : '1-Click Cancel Subscription'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* Brand Voice Memory Panel (Pro) */}
          <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-sm font-bold text-slate-900">Brand Voice Memory</h2>
                <p className="text-xs text-slate-600">
                  Keep shop name, tone, and return rules consistent across every output.
                </p>
              </div>
              <span
                className={`rounded border px-2 py-0.5 text-[11px] font-bold uppercase ${
                  isPaidPlan
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-slate-300 bg-slate-100 text-slate-700'
                }`}
              >
                {isPaidPlan ? 'Pro Unlocked' : 'Pro Tier'}
              </span>
            </div>

            {!isPaidPlan && (
              <p className="mt-3 rounded border border-slate-200 bg-slate-50 p-2.5 text-xs text-slate-700">
                Upgrade to <strong>Pro IDR</strong>, <strong>Pro USD</strong>, or{' '}
                <strong>Shop USD</strong> above to save your permanent Brand Voice profile in
                Cloudflare D1.
              </p>
            )}

            <form onSubmit={handleSaveBrandVoice} className="mt-3.5 space-y-3">
              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="brand-shop-name" className="font-semibold text-slate-800">
                    Shop Name
                  </label>
                  <span className="font-mono text-[11px] text-slate-500">
                    {brandProfile.shopName.length}/100
                  </span>
                </div>
                <input
                  id="brand-shop-name"
                  type="text"
                  maxLength={100}
                  disabled={!isPaidPlan || isBrandLoading}
                  placeholder="e.g. Studio Kayu Nusantara / Northwood Leather Co."
                  value={brandProfile.shopName}
                  onChange={(e) =>
                    setBrandProfile((prev) => ({ ...prev, shopName: e.target.value }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
                />
              </div>

              <div>
                <label
                  htmlFor="brand-tone"
                  className="block text-xs font-semibold text-slate-800"
                >
                  Default Tone Preference
                </label>
                <select
                  id="brand-tone"
                  disabled={!isPaidPlan || isBrandLoading}
                  value={brandProfile.tonePreference}
                  onChange={(e) =>
                    setBrandProfile((prev) => ({
                      ...prev,
                      tonePreference: e.target.value as ReplyTone
                    }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
                >
                  <option value="friendly">Friendly &amp; Warm</option>
                  <option value="professional">Crisp &amp; Professional</option>
                  <option value="empathetic">Empathetic De-escalation</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <label htmlFor="brand-return-policy" className="font-semibold text-slate-800">
                    Return &amp; Warranty Policy Summary
                  </label>
                  <span className="font-mono text-[11px] text-slate-500">
                    {brandProfile.returnPolicySummary.length}/500
                  </span>
                </div>
                <textarea
                  id="brand-return-policy"
                  rows={2}
                  maxLength={500}
                  disabled={!isPaidPlan || isBrandLoading}
                  placeholder="e.g. Free 14-day replacement for transit damage with unboxing photo/video."
                  value={brandProfile.returnPolicySummary}
                  onChange={(e) =>
                    setBrandProfile((prev) => ({
                      ...prev,
                      returnPolicySummary: e.target.value
                    }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
                />
              </div>

              <div>
                <div className="flex items-center justify-between text-xs">
                  <label
                    htmlFor="brand-custom-instructions"
                    className="font-semibold text-slate-800"
                  >
                    Custom Brand Instructions
                  </label>
                  <span className="font-mono text-[11px] text-slate-500">
                    {brandProfile.customInstructions.length}/500
                  </span>
                </div>
                <textarea
                  id="brand-custom-instructions"
                  rows={2}
                  maxLength={500}
                  disabled={!isPaidPlan || isBrandLoading}
                  placeholder="e.g. Highlight full-grain vegetable-tanned leather; avoid exaggeration words."
                  value={brandProfile.customInstructions}
                  onChange={(e) =>
                    setBrandProfile((prev) => ({
                      ...prev,
                      customInstructions: e.target.value
                    }))
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none disabled:bg-slate-50 disabled:text-slate-500"
                />
              </div>

              {brandMessage && (
                <div
                  className={`rounded border p-2.5 text-xs ${
                    brandMessage.kind === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : 'border-rose-200 bg-rose-50 text-rose-900'
                  }`}
                >
                  {brandMessage.text}
                </div>
              )}

              <button
                type="submit"
                disabled={!isPaidPlan || isBrandSaving || isBrandLoading}
                className="w-full rounded-md bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
              >
                {isBrandSaving ? 'Saving Brand Voice...' : 'Save Brand Voice Profile'}
              </button>
            </form>
          </section>
        </div>

        {/* Right Column: Web Copy-Paste Copilot Workspace (7 cols on lg) */}
        <div className="lg:col-span-7">
          <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            {/* Copilot Top Bar: Mode Tabs & Model Badge */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
              <div className="inline-flex rounded-md border border-slate-300 bg-slate-50 p-0.5 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setActiveTab('seo')}
                  className={`rounded px-3.5 py-1.5 ${
                    activeTab === 'seo'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  1-Click SEO Optimizer
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('reply')}
                  className={`rounded px-3.5 py-1.5 ${
                    activeTab === 'reply'
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-700 hover:bg-white'
                  }`}
                >
                  Buyer Review Reply
                </button>
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-slate-700">
                <input
                  type="checkbox"
                  disabled={!quota.supportsProModel}
                  checked={quota.supportsProModel && preferProModel}
                  onChange={(e) => setPreferProModel(e.target.checked)}
                  className="rounded border-slate-300 text-slate-900 focus:ring-0 disabled:opacity-50"
                />
                <span className="font-medium">
                  Pro Model ({AI_MODELS.PRO})
                  {!quota.supportsProModel && (
                    <span className="ml-1 text-[11px] text-slate-500">[Pro]</span>
                  )}
                </span>
              </label>
            </div>

            {/* TAB 1: SEO OPTIMIZER */}
            {activeTab === 'seo' ? (
              <div className="mt-5">
                <form onSubmit={handleRunSeoOptimize} className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-800">Marketplace:</span>
                      <div className="inline-flex rounded border border-slate-300 bg-slate-50 p-0.5 text-xs font-semibold">
                        <button
                          type="button"
                          onClick={() => loadSeoPreset('etsy')}
                          className={`rounded px-3 py-1 ${
                            seoPlatform === 'etsy'
                              ? 'bg-slate-900 text-white'
                              : 'text-slate-700 hover:bg-white'
                          }`}
                        >
                          Etsy (140 chars · 13×20)
                        </button>
                        <button
                          type="button"
                          onClick={() => loadSeoPreset('shopee')}
                          className={`rounded px-3 py-1 ${
                            seoPlatform === 'shopee'
                              ? 'bg-slate-900 text-white'
                              : 'text-slate-700 hover:bg-white'
                          }`}
                        >
                          Shopee (100–255 chars)
                        </button>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <label htmlFor="seo-lang" className="text-xs font-medium text-slate-600">
                        Output Language:
                      </label>
                      <select
                        id="seo-lang"
                        value={seoLanguage}
                        onChange={(e) => setSeoLanguage(e.target.value as LanguagePreference)}
                        className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 focus:border-slate-900 focus:outline-none"
                      >
                        {LANGUAGE_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  {/* Draft Product Title */}
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="seo-title-input" className="text-xs font-semibold text-slate-800">
                        Current / Draft Product Title ({seoPlatformRules.label})
                      </label>
                      <span
                        className={`font-mono text-xs font-semibold ${
                          seoInputTitleEval.status === 'over_limit'
                            ? 'text-rose-700'
                            : seoInputTitleEval.status === 'optimal'
                              ? 'text-emerald-700'
                              : 'text-slate-600'
                        }`}
                      >
                        {seoInputTitleEval.charCount} / {seoPlatformRules.titleMaxChars} chars
                      </span>
                    </div>
                    <textarea
                      id="seo-title-input"
                      rows={2}
                      required
                      maxLength={300}
                      value={seoTitleInput}
                      onChange={(e) => setSeoTitleInput(e.target.value)}
                      placeholder="Paste your draft or existing product title..."
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  {/* Current Tags & Description */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="seo-tags-input" className="block text-xs font-semibold text-slate-800">
                        Existing Tags / Keywords (optional)
                      </label>
                      <textarea
                        id="seo-tags-input"
                        rows={3}
                        value={seoTagsInput}
                        onChange={(e) => setSeoTagsInput(e.target.value)}
                        placeholder="Comma-separated seed keywords..."
                        className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between text-xs">
                        <label htmlFor="seo-desc-input" className="font-semibold text-slate-800">
                          Product Specs / Description Notes
                        </label>
                        <span className="font-mono text-[11px] text-slate-500">
                          {seoDescriptionInput.length}/4000
                        </span>
                      </div>
                      <textarea
                        id="seo-desc-input"
                        rows={3}
                        maxLength={4000}
                        value={seoDescriptionInput}
                        onChange={(e) => setSeoDescriptionInput(e.target.value)}
                        placeholder="Materials, dimensions, use case, gift occasion..."
                        className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                  </div>

                  {seoError && (
                    <div
                      role="alert"
                      className="rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900"
                    >
                      {seoError}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-slate-500">
                      Generates 3 character-checked titles, 13 tags &amp; bullet description (1 quota
                      action).
                    </span>
                    <button
                      type="submit"
                      disabled={isSeoStreaming}
                      className="rounded-md bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                    >
                      {isSeoStreaming
                        ? `Streaming SEO Pack (${seoStreamChars} chars)...`
                        : 'Generate 3 SEO Titles + 13 Tags'}
                    </button>
                  </div>
                </form>

                {/* Streaming Indicator */}
                {isSeoStreaming && (
                  <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">
                        Streaming via SSE ({seoModelUsed ?? AI_MODELS.STANDARD})...
                      </span>
                      <span className="font-mono">{seoStreamChars} chars received</span>
                    </div>
                    <p className="mt-1 text-[11px] text-slate-500">
                      Validating platform character limits ({seoPlatformRules.titleMaxChars} max
                      title chars · {seoPlatformRules.maxTags} tags)...
                    </p>
                  </div>
                )}

                {/* SEO Results Display */}
                {seoTitlesResult && seoTagsResult && seoDescResult && (
                  <div className="mt-6 space-y-5 border-t border-slate-200 pt-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-900">
                        Generated SEO Pack ({seoPlatformRules.label})
                      </h3>
                      {seoModelUsed && (
                        <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-600">
                          Model: {seoModelUsed}
                        </span>
                      )}
                    </div>

                    {/* 3 SEO Titles with Real-Time Character Counters */}
                    <div className="space-y-3">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                        3 SEO Title Angles (Editable with Live Character Guard)
                      </h4>
                      {seoTitlesResult.map((item, idx) => {
                        const evalInfo = evaluateTitleLength(item.title, seoPlatform);
                        const copyKey = `seo-title-${idx}`;
                        return (
                          <div
                            key={idx}
                            className="rounded-md border border-slate-200 bg-slate-50 p-3"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-800">
                                Option {idx + 1} · {item.angle}
                              </span>
                              <div className="flex items-center gap-2">
                                <span
                                  className={`rounded border px-2 py-0.5 font-mono text-[11px] font-semibold ${
                                    evalInfo.status === 'over_limit'
                                      ? 'border-rose-200 bg-rose-50 text-rose-800'
                                      : evalInfo.status === 'optimal'
                                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                                        : 'border-amber-200 bg-amber-50 text-amber-800'
                                  }`}
                                >
                                  {evalInfo.charCount} / {evalInfo.maxAllowed} chars
                                </span>
                                <button
                                  type="button"
                                  onClick={() => void handleCopy(item.title.trim(), copyKey)}
                                  className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                                >
                                  {copiedId === copyKey ? 'Copied' : 'Copy'}
                                </button>
                              </div>
                            </div>

                            <textarea
                              rows={2}
                              aria-label={`SEO Title Option ${idx + 1}`}
                              value={item.title}
                              onChange={(e) => {
                                const updated = e.target.value;
                                setSeoTitlesResult((prev) =>
                                  prev
                                    ? prev.map((entry, i) =>
                                        i === idx ? { ...entry, title: updated } : entry
                                      )
                                    : prev
                                );
                              }}
                              className="mt-2 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                            />
                          </div>
                        );
                      })}
                    </div>

                    {/* 13 Long-Tail Tags */}
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-600">
                          13 Long-Tail Tags (Max {seoPlatformRules.tagMaxChars} chars each)
                        </h4>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopy(seoTagsResult.join(', '), 'seo-all-tags')
                          }
                          className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                        >
                          {copiedId === 'seo-all-tags' ? 'Copied' : 'Copy All 13 Tags'}
                        </button>
                      </div>

                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {(seoGeneratedTagsEval?.items ?? []).map((tagItem, idx) => {
                          const tagCopyKey = `seo-tag-${idx}`;
                          return (
                            <button
                              key={idx}
                              type="button"
                              onClick={() => void handleCopy(tagItem.tag, tagCopyKey)}
                              title="Click to copy tag"
                              className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs ${
                                tagItem.isOverLimit || tagItem.isDuplicate
                                  ? 'border-rose-300 bg-rose-50 text-rose-900'
                                  : 'border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100'
                              }`}
                            >
                              <span>
                                {copiedId === tagCopyKey ? 'Copied' : tagItem.tag}
                              </span>
                              <span className="font-mono text-[10px] text-slate-500">
                                {tagItem.charCount}/{tagItem.maxChars}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Structured Product Description */}
                    <div className="rounded-md border border-slate-200 bg-slate-50 p-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                          Structured Listing Description
                        </h4>
                        <button
                          type="button"
                          onClick={() =>
                            void handleCopy(
                              formatFullDescription(seoDescResult),
                              'seo-full-desc'
                            )
                          }
                          className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                        >
                          {copiedId === 'seo-full-desc' ? 'Copied' : 'Copy Description'}
                        </button>
                      </div>

                      <div className="mt-2.5 space-y-2.5 text-xs leading-relaxed text-slate-800">
                        <p>{seoDescResult.hook}</p>
                        <ul className="space-y-1 pl-4">
                          {seoDescResult.bullets.map((bullet, idx) => (
                            <li key={idx} className="list-disc">
                              {bullet}
                            </li>
                          ))}
                        </ul>
                        {seoDescResult.closingNote && (
                          <p className="text-slate-700">{seoDescResult.closingNote}</p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* TAB 2: BUYER REVIEW REPLY */
              <div className="mt-5">
                <form onSubmit={handleRunReviewReply} className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-slate-800">Marketplace:</span>
                      <div className="inline-flex rounded border border-slate-300 bg-slate-50 p-0.5 text-xs font-semibold">
                        <button
                          type="button"
                          onClick={() => setReplyPlatform('etsy')}
                          className={`rounded px-3 py-1 ${
                            replyPlatform === 'etsy'
                              ? 'bg-slate-900 text-white'
                              : 'text-slate-700 hover:bg-white'
                          }`}
                        >
                          Etsy
                        </button>
                        <button
                          type="button"
                          onClick={() => setReplyPlatform('shopee')}
                          className={`rounded px-3 py-1 ${
                            replyPlatform === 'shopee'
                              ? 'bg-slate-900 text-white'
                              : 'text-slate-700 hover:bg-white'
                          }`}
                        >
                          Shopee
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      <span className="text-slate-500">Quick sample:</span>
                      <button
                        type="button"
                        onClick={() => loadReplySample('shopee', 1)}
                        className="rounded border border-slate-300 bg-white px-2 py-0.5 font-medium text-slate-700 hover:bg-slate-50"
                      >
                        1★ Shopee ID
                      </button>
                      <button
                        type="button"
                        onClick={() => loadReplySample('etsy', 1)}
                        className="rounded border border-slate-300 bg-white px-2 py-0.5 font-medium text-slate-700 hover:bg-slate-50"
                      >
                        1★ Etsy EN
                      </button>
                      <button
                        type="button"
                        onClick={() => loadReplySample('etsy', 5)}
                        className="rounded border border-slate-300 bg-white px-2 py-0.5 font-medium text-slate-700 hover:bg-slate-50"
                      >
                        5★ Praise
                      </button>
                    </div>
                  </div>

                  {/* Star Rating & Tone Selector */}
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <span className="block text-xs font-semibold text-slate-800">
                        Buyer Star Rating
                      </span>
                      <div className="mt-1.5 flex items-center gap-1.5">
                        {[1, 2, 3, 4, 5].map((star) => (
                          <button
                            key={star}
                            type="button"
                            onClick={() => {
                              setReplyRating(star);
                              if (star <= 2) setReplyTone('empathetic');
                            }}
                            className={`rounded border px-2.5 py-1 text-xs font-semibold ${
                              replyRating === star
                                ? star <= 2
                                  ? 'border-amber-800 bg-amber-800 text-white'
                                  : 'border-slate-900 bg-slate-900 text-white'
                                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            {star}★
                          </button>
                        ))}
                      </div>
                      {replyRating <= 2 && (
                        <p className="mt-1 text-[11px] text-amber-800">
                          De-escalation shield active: calm, non-defensive public response.
                        </p>
                      )}
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label htmlFor="reply-tone" className="block text-xs font-semibold text-slate-800">
                          Reply Tone
                        </label>
                        <select
                          id="reply-tone"
                          value={replyTone}
                          onChange={(e) => setReplyTone(e.target.value as ReplyTone)}
                          className="mt-1.5 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium capitalize text-slate-800 focus:border-slate-900 focus:outline-none"
                        >
                          {REPLY_TONES.map((t) => (
                            <option key={t} value={t}>
                              {t.charAt(0).toUpperCase() + t.slice(1)}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label htmlFor="reply-lang" className="block text-xs font-semibold text-slate-800">
                          Language
                        </label>
                        <select
                          id="reply-lang"
                          value={replyLanguage}
                          onChange={(e) =>
                            setReplyLanguage(e.target.value as LanguagePreference)
                          }
                          className="mt-1.5 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 focus:border-slate-900 focus:outline-none"
                        >
                          {LANGUAGE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  {/* Optional Product Title & Buyer Name */}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor="reply-product" className="block text-xs font-semibold text-slate-800">
                        Product Name (optional)
                      </label>
                      <input
                        id="reply-product"
                        type="text"
                        maxLength={260}
                        value={replyProductTitle}
                        onChange={(e) => setReplyProductTitle(e.target.value)}
                        placeholder="Purchased item title..."
                        className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="reply-buyer" className="block text-xs font-semibold text-slate-800">
                        Buyer First Name (optional)
                      </label>
                      <input
                        id="reply-buyer"
                        type="text"
                        maxLength={80}
                        value={replyBuyerName}
                        onChange={(e) => setReplyBuyerName(e.target.value)}
                        placeholder="e.g. Sarah / Kak Budi"
                        className="mt-1 w-full rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Buyer Review Text */}
                  <div>
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="reply-review-text" className="font-semibold text-slate-800">
                        Buyer Review Text
                      </label>
                      <span className="font-mono text-[11px] text-slate-500">
                        {replyReviewText.length}/2000
                      </span>
                    </div>
                    <textarea
                      id="reply-review-text"
                      rows={3}
                      required
                      maxLength={2000}
                      value={replyReviewText}
                      onChange={(e) => setReplyReviewText(e.target.value)}
                      placeholder="Paste the buyer's 1–5★ review or complaint text here..."
                      className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  {replyError && (
                    <div
                      role="alert"
                      className="rounded-md border border-rose-200 bg-rose-50 p-3 text-xs text-rose-900"
                    >
                      {replyError}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-slate-500">
                      Drafts 3 public-safe response variations with prompt-injection sanitization.
                    </span>
                    <button
                      type="submit"
                      disabled={isReplyStreaming}
                      className="rounded-md bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                    >
                      {isReplyStreaming
                        ? `Streaming Replies (${replyStreamChars} chars)...`
                        : 'Draft 3 Review Replies'}
                    </button>
                  </div>
                </form>

                {/* Streaming Indicator */}
                {isReplyStreaming && (
                  <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-3.5 text-xs text-slate-700">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-900">
                        Streaming via SSE ({replyModelUsed ?? AI_MODELS.STANDARD})...
                      </span>
                      <span className="font-mono">{replyStreamChars} chars received</span>
                    </div>
                  </div>
                )}

                {/* 3 Reply Variations */}
                {replyResult && (
                  <div className="mt-6 space-y-3 border-t border-slate-200 pt-5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-slate-900">
                        3 Buyer Reply Variations ({replyRating}★ ·{' '}
                        {replyResult.detectedLanguage.toUpperCase()})
                      </h3>
                      {replyModelUsed && (
                        <span className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 font-mono text-[11px] text-slate-600">
                          Model: {replyModelUsed}
                        </span>
                      )}
                    </div>

                    {replyResult.replies.map((option, idx) => {
                      const replyCopyKey = `reply-opt-${idx}`;
                      return (
                        <div
                          key={idx}
                          className="rounded-md border border-slate-200 bg-slate-50 p-3.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-800">
                              Variation {idx + 1} · {option.toneLabel}
                            </span>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-[11px] text-slate-500">
                                {option.replyText.length} chars
                              </span>
                              <button
                                type="button"
                                onClick={() => void handleCopy(option.replyText, replyCopyKey)}
                                className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                              >
                                {copiedId === replyCopyKey ? 'Copied' : 'Copy Reply'}
                              </button>
                            </div>
                          </div>
                          <p className="mt-2 whitespace-pre-line text-xs leading-relaxed text-slate-800">
                            {option.replyText}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
