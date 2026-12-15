import { useEffect, useState } from 'react';
import { QUOTA_LIMITS, type MvpPlatformId, type QuotaSnapshot } from '@sellpilot/shared';
import { HeaderQuota } from './components/HeaderQuota.js';
import { SeoTab } from './components/SeoTab.js';
import { ReplyTab } from './components/ReplyTab.js';
import { AuthSheet } from './components/AuthSheet.js';
import { PaywallSheet } from './components/PaywallSheet.js';
import { BrandVoiceSheet } from './components/BrandVoiceSheet.js';
import { FeedbackSheet } from './components/FeedbackSheet.js';
import {
  loadSessionState,
  saveAuthSession,
  saveCachedQuota,
  saveLastPlatform
} from './lib/storage.js';
import {
  cancelProSubscription,
  createDodoCheckout,
  createMidtransCheckout,
  fetchQuotaSnapshot,
  loginWithEmailQuick,
  requestEmailOtpCode
} from './lib/api-client.js';
import { requestActiveTabContext } from './lib/tab-bridge.js';
import type { ExtractedListingContext, ExtractedReviewContext } from '../content/types.js';

export function App() {
  const [activeTab, setActiveTab] = useState<'seo' | 'reply'>('seo');
  const [platform, setPlatform] = useState<MvpPlatformId>('etsy');
  const [deviceId, setDeviceId] = useState<string>('');
  const [apiBaseUrl, setApiBaseUrl] = useState<string>('http://127.0.0.1:8787');
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [quota, setQuota] = useState<QuotaSnapshot | null>(null);
  const [tabHint, setTabHint] = useState<string | null>(null);

  const [authOpen, setAuthOpen] = useState(false);
  const [paywallOpen, setPaywallOpen] = useState(false);
  const [brandVoiceOpen, setBrandVoiceOpen] = useState(false);
  const [feedbackOpen, setFeedbackOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function bootstrap() {
      const state = await loadSessionState();
      if (cancelled) return;
      setDeviceId(state.deviceId);
      setApiBaseUrl(state.apiBaseUrl);
      setAuthToken(state.authToken);
      setUserEmail(state.userEmail);
      setPlatform(state.lastPlatform);

      if (state.cachedQuota) {
        setQuota(state.cachedQuota);
      } else {
        setQuota({
          authenticated: Boolean(state.authToken),
          email: state.userEmail,
          tier: state.authToken ? 'free' : 'anonymous',
          status: 'active',
          quotaLimit: state.authToken
            ? QUOTA_LIMITS.FREE_LOGIN_MONTHLY
            : QUOTA_LIMITS.ANONYMOUS_TRIAL_TOTAL,
          quotaUsed: 0,
          quotaRemaining: state.authToken
            ? QUOTA_LIMITS.FREE_LOGIN_MONTHLY
            : QUOTA_LIMITS.ANONYMOUS_TRIAL_TOTAL,
          cycleResetAt: null,
          supportsProModel: false,
          supportsBrandVoice: false
        });
      }

      try {
        const fresh = await fetchQuotaSnapshot({
          apiBaseUrl: state.apiBaseUrl,
          deviceId: state.deviceId,
          authToken: state.authToken
        });
        if (!cancelled) {
          setQuota(fresh);
          await saveCachedQuota(fresh);
        }
      } catch {
        // Offline / API not running yet: keep local cached quota gracefully
      }
    }
    void bootstrap();
    return () => {
      cancelled = true;
    };
  }, []);

  function handlePlatformChange(next: MvpPlatformId) {
    setPlatform(next);
    void saveLastPlatform(next);
  }

  function handleQuotaUpdated(next: QuotaSnapshot) {
    setQuota(next);
    void saveCachedQuota(next);
  }

  async function handleReadListingFromTab(): Promise<ExtractedListingContext | null> {
    const res = await requestActiveTabContext();
    setTabHint(res.hint ?? (res.listing ? `Loaded context from ${res.platform?.toUpperCase()} tab.` : null));
    return res.listing;
  }

  async function handleReadReviewFromTab(): Promise<ExtractedReviewContext | null> {
    const res = await requestActiveTabContext();
    setTabHint(res.hint ?? (res.review ? `Loaded buyer review from ${res.platform?.toUpperCase()} tab.` : null));
    return res.review;
  }

  async function handleRequestEmailCode(email: string) {
    return requestEmailOtpCode({ apiBaseUrl, deviceId, authToken }, email);
  }

  async function handleEmailSignIn(
    email: string,
    verificationCode: string,
    countryCode: 'ID' | 'US'
  ) {
    const authRes = await loginWithEmailQuick(
      { apiBaseUrl, deviceId, authToken },
      email,
      verificationCode,
      countryCode
    );
    setAuthToken(authRes.token);
    setUserEmail(authRes.user.email);
    setQuota(authRes.quota);
    await saveAuthSession({
      authToken: authRes.token,
      userEmail: authRes.user.email,
      quota: authRes.quota
    });
  }

  async function handleSignOut() {
    setAuthToken(null);
    setUserEmail(null);
    await saveAuthSession({ authToken: null, userEmail: null, quota: null });
    try {
      const anonQuota = await fetchQuotaSnapshot({
        apiBaseUrl,
        deviceId,
        authToken: null
      });
      setQuota(anonQuota);
      await saveCachedQuota(anonQuota);
    } catch {
      setQuota({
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
      });
    }
  }

  async function handleMidtransCheckout() {
    const session = await createMidtransCheckout({ apiBaseUrl, deviceId, authToken });
    window.open(session.checkoutUrl, '_blank', 'noopener,noreferrer');
    setPaywallOpen(false);
  }

  async function handleDodoCheckout(plan: 'pro_usd' | 'shop_usd') {
    const session = await createDodoCheckout({ apiBaseUrl, deviceId, authToken }, plan);
    window.open(session.checkoutUrl, '_blank', 'noopener,noreferrer');
    setPaywallOpen(false);
  }

  async function handleCancelSubscription() {
    const res = await cancelProSubscription({ apiBaseUrl, deviceId, authToken });
    const refreshed = await fetchQuotaSnapshot({ apiBaseUrl, deviceId, authToken });
    setQuota(refreshed);
    await saveCachedQuota(refreshed);
    return res;
  }

  function handleQuotaExceeded() {
    if (!quota?.authenticated) {
      setAuthOpen(true);
    } else {
      setPaywallOpen(true);
    }
  }

  const apiCtx = { apiBaseUrl, deviceId, authToken };

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-[420px] flex-col bg-slate-50 text-slate-900">
      <HeaderQuota
        quota={quota}
        userEmail={userEmail}
        onOpenAuth={() => setAuthOpen(true)}
        onOpenPaywall={() => setPaywallOpen(true)}
        onOpenBrandVoice={() => setBrandVoiceOpen(true)}
        onSignOut={() => void handleSignOut()}
      />

      {/* Primary Copilot Mode Switcher */}
      <nav className="grid grid-cols-2 border-b border-slate-200 bg-white px-3 pt-2 text-xs font-semibold">
        <button
          type="button"
          onClick={() => setActiveTab('seo')}
          className={`border-b-2 pb-2 text-center transition-colors ${
            activeTab === 'seo'
              ? 'border-slate-900 text-slate-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          SEO Optimizer
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('reply')}
          className={`border-b-2 pb-2 text-center transition-colors ${
            activeTab === 'reply'
              ? 'border-slate-900 text-slate-900'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Review Reply
        </button>
      </nav>

      <main className="flex-1">
        {activeTab === 'seo' ? (
          <SeoTab
            platform={platform}
            onPlatformChange={handlePlatformChange}
            apiCtx={apiCtx}
            supportsProModel={Boolean(quota?.supportsProModel)}
            onReadTab={handleReadListingFromTab}
            tabHint={tabHint}
            onQuotaUpdated={handleQuotaUpdated}
            onQuotaExceeded={handleQuotaExceeded}
          />
        ) : (
          <ReplyTab
            platform={platform}
            onPlatformChange={handlePlatformChange}
            apiCtx={apiCtx}
            supportsProModel={Boolean(quota?.supportsProModel)}
            onReadReview={handleReadReviewFromTab}
            tabHint={tabHint}
            onQuotaUpdated={handleQuotaUpdated}
            onQuotaExceeded={handleQuotaExceeded}
          />
        )}
      </main>

      <footer className="flex items-center justify-between gap-2 border-t border-slate-200 bg-white px-3 py-2 text-[11px] text-slate-500">
        <span className="truncate">Manual review &amp; 1-click copy only</span>
        <button
          type="button"
          onClick={() => setFeedbackOpen(true)}
          className="shrink-0 font-medium text-slate-700 underline hover:text-slate-900"
        >
          1-Click Feedback
        </button>
      </footer>

      <AuthSheet
        open={authOpen}
        onClose={() => setAuthOpen(false)}
        onRequestEmailCode={handleRequestEmailCode}
        onEmailSignIn={handleEmailSignIn}
      />

      <PaywallSheet
        open={paywallOpen}
        authenticated={Boolean(quota?.authenticated)}
        quota={quota}
        onClose={() => setPaywallOpen(false)}
        onRequireLogin={() => setAuthOpen(true)}
        onCheckoutMidtrans={handleMidtransCheckout}
        onCheckoutDodo={handleDodoCheckout}
        onCancelSubscription={handleCancelSubscription}
      />

      <BrandVoiceSheet
        open={brandVoiceOpen}
        supportsBrandVoice={Boolean(quota?.supportsBrandVoice)}
        apiCtx={apiCtx}
        onClose={() => setBrandVoiceOpen(false)}
        onOpenPaywall={() => setPaywallOpen(true)}
      />

      <FeedbackSheet
        open={feedbackOpen}
        platform={platform}
        activeTab={activeTab}
        apiCtx={apiCtx}
        onClose={() => setFeedbackOpen(false)}
      />
    </div>
  );
}
