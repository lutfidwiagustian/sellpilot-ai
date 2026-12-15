import { PLAN_CATALOG, QUOTA_LIMITS } from '@sellpilot/shared';
import { TitleTagChecker } from '../components/TitleTagChecker.js';

interface LandingPageProps {
  onNavigate: (path: string) => void;
}

export function LandingPage({ onNavigate }: LandingPageProps) {
  return (
    <div>
      {/* Hero Section */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-5xl px-4 py-14 sm:py-20">
          <div className="max-w-3xl">
            <span className="inline-flex items-center gap-2 rounded border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-800">
              Chrome &amp; Microsoft Edge Side Panel Extension + Companion Web Copilot
            </span>

            <h1 className="mt-4 text-3xl font-bold tracking-tight text-slate-900 sm:text-5xl">
              Write high-converting SEO listings and calm 1–2★ review replies in one click.
            </h1>

            <p className="mt-4 text-base leading-relaxed text-slate-600 sm:text-lg">
              SellPilot AI is an AI listing SEO optimizer and review reply assistant browser
              extension for Etsy, Shopify, and Shopee sellers. Read your active marketplace tab on
              demand in the Side Panel—or paste directly in our Web Copilot—to get 3
              character-verified SEO titles, 13 long-tail tags, structured descriptions, and
              de-escalating buyer replies.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3">
              <a
                href="/dashboard"
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate('/dashboard');
                }}
                className="rounded-md bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Open Web Copilot &amp; Quota Dashboard
              </a>
              <a
                href="#free-checker"
                className="rounded-md border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                Try Free Title &amp; Tag Checker
              </a>
              <a
                href="#pricing"
                className="rounded-md border border-slate-300 bg-slate-50 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Honest Pricing (IDR &amp; USD)
              </a>
            </div>

            <p className="mt-3 text-xs text-slate-500">
              Try {QUOTA_LIMITS.ANONYMOUS_TRIAL_TOTAL} AI actions immediately without creating an account · Unlock{' '}
              {QUOTA_LIMITS.FREE_LOGIN_MONTHLY} free actions/month on sign-in · Active v1.0 DOM
              readers for Etsy &amp; Shopee Seller Centre (Shopify Admin ready).
            </p>
          </div>
        </div>
      </section>

      {/* Core Features Grid */}
      <section className="mx-auto max-w-5xl px-4 py-14">
        <div className="grid gap-5 md:grid-cols-3">
          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              1-Click SEO Pack
            </span>
            <h2 className="mt-1.5 text-base font-semibold text-slate-900">
              Platform-Exact Character Guard
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Generates 3 distinct SEO title angles (≤140 chars for Etsy, 100–255 chars for Shopee),
              13 unique long-tail tags, and scannable bullet-point descriptions.
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              Reputation Shield
            </span>
            <h2 className="mt-1.5 text-base font-semibold text-slate-900">
              1–2★ Review De-escalation
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Detects English or Bahasa Indonesia automatically and drafts 3 calm, professional
              responses that protect your public shop trust without defensive wording.
            </p>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700">
              100% Marketplace-Safe
            </span>
            <h2 className="mt-1.5 text-base font-semibold text-slate-900">
              Human-in-the-Loop Copilot
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              Zero risky auto-submit bots or background scraping. SellPilot only reads your active
              tab when you click Read Tab, and you review &amp; paste with 1-click Copy.
            </p>
          </div>
        </div>
      </section>

      {/* Embedded Free Lead Magnet Tool */}
      <section id="free-checker" className="mx-auto max-w-5xl px-4 pb-14">
        <TitleTagChecker onNavigate={onNavigate} />
      </section>

      {/* Transparent Dual-Currency Pricing */}
      <section id="pricing" className="border-t border-slate-200 bg-white py-14">
        <div className="mx-auto max-w-5xl px-4">
          <div className="max-w-2xl">
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              Transparent Pricing — No Hidden Annual Traps
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Batal 1-klik kapan saja, tanpa perpanjangan diam-diam. Pay locally in IDR via QRIS /
              Virtual Account (Midtrans) or globally in USD (Dodo Payments).
            </p>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {/* Free Tier */}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-5">
              <h3 className="text-sm font-semibold text-slate-900">Free Starter</h3>
              <div className="mt-2 text-2xl font-bold text-slate-900">
                $0 <span className="text-xs font-normal text-slate-500">/ forever</span>
              </div>
              <ul className="mt-4 space-y-2 text-xs text-slate-700">
                <li>• 5 instant trial actions with zero login</li>
                <li>• 20 free actions / month after sign-in</li>
                <li>• Etsy &amp; Shopee SEO + Review Reply</li>
                <li>• Fast streaming via Gemini 2.5 Flash-Lite</li>
              </ul>
            </div>

            {/* Pro IDR */}
            <div className="rounded-lg border-2 border-slate-900 bg-white p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  {PLAN_CATALOG.pro_idr.name}
                </h3>
                <span className="rounded bg-emerald-100 px-2 py-0.5 text-[10px] font-bold text-emerald-800">
                  UMKM ID
                </span>
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900">
                {PLAN_CATALOG.pro_idr.priceDisplay}{' '}
                <span className="text-xs font-normal text-slate-500">/ bulan</span>
              </div>
              <ul className="mt-4 space-y-2 text-xs text-slate-700">
                <li>• 500 aksi SEO &amp; Balasan Ulasan / bulan</li>
                <li>• Model Pro Gemini 3.1 Flash-Lite + Brand Voice</li>
                <li>• Bayar praktis via QRIS, Virtual Account, GoPay</li>
                <li>• Batal 1-klik kapan saja tanpa auto-renew diam-diam</li>
              </ul>
            </div>

            {/* Pro / Shop USD */}
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-slate-900">
                  {PLAN_CATALOG.pro_usd.name}
                </h3>
                <span className="rounded bg-slate-200 px-2 py-0.5 text-[10px] font-bold text-slate-800">
                  GLOBAL
                </span>
              </div>
              <div className="mt-2 text-2xl font-bold text-slate-900">
                {PLAN_CATALOG.pro_usd.priceDisplay}{' '}
                <span className="text-xs font-normal text-slate-500">
                  / month (Shop: {PLAN_CATALOG.shop_usd.priceDisplay}/mo)
                </span>
              </div>
              <ul className="mt-4 space-y-2 text-xs text-slate-700">
                <li>• 500 actions/mo on Pro · 2,000 actions/mo on Shop</li>
                <li>• Gemini 3.1 Flash-Lite + Brand Voice Memory</li>
                <li>• Global Card &amp; Wallet checkout via Dodo Payments</li>
                <li>• 1-click cancel anytime — zero lock-in</li>
              </ul>
            </div>
          </div>

          <div className="mt-6 text-xs text-slate-500">
            Review our{' '}
            <button
              type="button"
              onClick={() => onNavigate('/privacy')}
              className="font-medium text-slate-800 underline"
            >
              Manifest-Synced Privacy Policy
            </button>{' '}
            and{' '}
            <button
              type="button"
              onClick={() => onNavigate('/terms')}
              className="font-medium text-slate-800 underline"
            >
              Terms of Service
            </button>
            .
          </div>
        </div>
      </section>
    </div>
  );
}
