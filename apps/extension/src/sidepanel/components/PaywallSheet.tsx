import { useState } from 'react';
import {
  PLAN_CATALOG,
  isPaidProPlan,
  type CancelSubscriptionResponse,
  type QuotaSnapshot
} from '@sellpilot/shared';

interface PaywallSheetProps {
  open: boolean;
  authenticated: boolean;
  quota: QuotaSnapshot | null;
  onClose: () => void;
  onRequireLogin: () => void;
  onCheckoutMidtrans: () => Promise<void>;
  onCheckoutDodo: (plan: 'pro_usd' | 'shop_usd') => Promise<void>;
  onCancelSubscription: () => Promise<CancelSubscriptionResponse>;
}

export function PaywallSheet({
  open,
  authenticated,
  quota,
  onClose,
  onRequireLogin,
  onCheckoutMidtrans,
  onCheckoutDodo,
  onCancelSubscription
}: PaywallSheetProps) {
  const [currency, setCurrency] = useState<'IDR' | 'USD'>('IDR');
  const [loadingPlan, setLoadingPlan] = useState<string | null>(null);
  const [canceling, setCanceling] = useState(false);
  const [cancelConfirmation, setCancelConfirmation] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const isPro = quota ? isPaidProPlan(quota.tier) : false;
  const activePlanItem = isPro && quota && quota.tier !== 'anonymous' ? PLAN_CATALOG[quota.tier] : null;
  const isCanceled = quota?.status === 'canceled';

  async function handleSelectPlan(plan: 'pro_idr' | 'pro_usd' | 'shop_usd') {
    if (!authenticated) {
      onClose();
      onRequireLogin();
      return;
    }
    setLoadingPlan(plan);
    setError(null);
    try {
      if (plan === 'pro_idr') {
        await onCheckoutMidtrans();
      } else {
        await onCheckoutDodo(plan);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Checkout unavailable. Try again shortly.');
    } finally {
      setLoadingPlan(null);
    }
  }

  async function handleOneClickCancel() {
    setCanceling(true);
    setError(null);
    try {
      const res = await onCancelSubscription();
      setCancelConfirmation(res.message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel subscription right now.');
    } finally {
      setCanceling(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-slate-900/40 p-2 sm:items-center">
      <div className="max-h-[92vh] w-full max-w-sm overflow-y-auto rounded-lg border border-slate-200 bg-white p-4 shadow-lg">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">
              {isPro ? 'Manage SellPilot Pro Plan' : 'Upgrade to SellPilot Pro'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Batal 1-klik kapan saja, tanpa perpanjangan diam-diam.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Plan Sheet"
            className="rounded px-1.5 py-0.5 text-xs text-slate-500 hover:bg-slate-100"
          >
            ✕
          </button>
        </div>

        {isPro && activePlanItem ? (
          <div className="mt-3 space-y-3">
            <div className="rounded border border-slate-200 bg-slate-50 p-3 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold text-slate-900">{activePlanItem.name}</span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                    isCanceled
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-emerald-100 text-emerald-800'
                  }`}
                >
                  {quota?.status}
                </span>
              </div>
              <p className="mt-1.5 text-slate-700">
                Quota remaining:{' '}
                <strong>
                  {quota?.quotaRemaining} / {quota?.quotaLimit}
                </strong>
              </p>
              {quota?.cycleResetAt && (
                <p className="mt-1 text-slate-600">
                  {isCanceled ? 'Pro access valid until:' : 'Current cycle ends:'}{' '}
                  {new Date(quota.cycleResetAt).toLocaleDateString()}
                </p>
              )}
            </div>

            {cancelConfirmation && (
              <div className="rounded border border-emerald-200 bg-emerald-50 p-2.5 text-xs text-emerald-900">
                {cancelConfirmation}
              </div>
            )}

            {!isCanceled ? (
              <button
                type="button"
                disabled={canceling}
                onClick={() => void handleOneClickCancel()}
                className="w-full rounded border border-rose-300 bg-white px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50 disabled:opacity-50"
              >
                {canceling
                  ? 'Canceling Subscription...'
                  : '1-Click Cancel Subscription (Keep Access Until Cycle End)'}
              </button>
            ) : (
              <p className="text-xs leading-relaxed text-slate-600">
                Your renewal is canceled. You will not be billed again, and your Pro quota stays
                active until the end of your current billing cycle.
              </p>
            )}
          </div>
        ) : (
          <>
            <div className="mt-3 grid grid-cols-2 gap-1 rounded border border-slate-200 bg-slate-100 p-1 text-xs">
              <button
                type="button"
                onClick={() => setCurrency('IDR')}
                className={`rounded py-1 font-medium ${
                  currency === 'IDR' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Indonesia (IDR)
              </button>
              <button
                type="button"
                onClick={() => setCurrency('USD')}
                className={`rounded py-1 font-medium ${
                  currency === 'USD' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
                }`}
              >
                Global (USD)
              </button>
            </div>

            {currency === 'IDR' ? (
              <div className="mt-3 rounded border border-slate-300 bg-slate-50 p-3">
                <div className="flex items-baseline justify-between">
                  <span className="text-xs font-semibold text-slate-900">
                    {PLAN_CATALOG.pro_idr.name}
                  </span>
                  <span className="text-sm font-bold text-slate-900">
                    {PLAN_CATALOG.pro_idr.priceDisplay}
                    <span className="text-xs font-normal text-slate-500"> / bln</span>
                  </span>
                </div>
                <ul className="mt-2 space-y-1 text-xs text-slate-700">
                  <li>• 500 optimasi SEO &amp; balasan ulasan / bulan</li>
                  <li>• Akses model Pro (Gemini 3.1 Flash-Lite) + Brand Voice</li>
                  <li>• Pembayaran lokal: QRIS, Virtual Account, GoPay (Midtrans)</li>
                  <li>• Batal 1-klik kapan saja, tanpa jebakan auto-renew tahunan</li>
                </ul>
                <button
                  type="button"
                  disabled={loadingPlan !== null}
                  onClick={() => void handleSelectPlan('pro_idr')}
                  className="mt-3 w-full rounded bg-emerald-700 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                >
                  {loadingPlan === 'pro_idr'
                    ? 'Opening Midtrans...'
                    : authenticated
                      ? 'Bayar Rp79.000 via QRIS / VA'
                      : 'Sign In & Upgrade (Rp79.000)'}
                </button>
              </div>
            ) : (
              <div className="mt-3 space-y-2.5">
                <div className="rounded border border-slate-300 bg-slate-50 p-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs font-semibold text-slate-900">
                      {PLAN_CATALOG.pro_usd.name}
                    </span>
                    <span className="text-sm font-bold text-slate-900">
                      {PLAN_CATALOG.pro_usd.priceDisplay}
                      <span className="text-xs font-normal text-slate-500"> / mo</span>
                    </span>
                  </div>
                  <ul className="mt-1.5 space-y-1 text-xs text-slate-700">
                    <li>• 500 SEO &amp; Review Reply actions / month</li>
                    <li>• Gemini 3.1 Flash-Lite Pro mode + Brand Voice Memory</li>
                    <li>• 1-click cancel anytime — zero surprise annual renewals</li>
                  </ul>
                  <button
                    type="button"
                    disabled={loadingPlan !== null}
                    onClick={() => void handleSelectPlan('pro_usd')}
                    className="mt-2.5 w-full rounded bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    {loadingPlan === 'pro_usd' ? 'Opening Checkout...' : 'Choose Pro — $12/mo'}
                  </button>
                </div>

                <div className="rounded border border-slate-200 bg-white p-3">
                  <div className="flex items-baseline justify-between">
                    <span className="text-xs font-semibold text-slate-900">
                      {PLAN_CATALOG.shop_usd.name}
                    </span>
                    <span className="text-sm font-bold text-slate-900">
                      {PLAN_CATALOG.shop_usd.priceDisplay}
                      <span className="text-xs font-normal text-slate-500"> / mo</span>
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-slate-600">
                    2,000 actions/month + default Gemini 3.1 Flash-Lite for multi-SKU stores.
                  </p>
                  <button
                    type="button"
                    disabled={loadingPlan !== null}
                    onClick={() => void handleSelectPlan('shop_usd')}
                    className="mt-2 w-full rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                  >
                    {loadingPlan === 'shop_usd' ? 'Opening Checkout...' : 'Choose Shop — $24/mo'}
                  </button>
                </div>
              </div>
            )}
          </>
        )}

        {error && (
          <div className="mt-2.5 rounded border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700">
            {error}
          </div>
        )}
      </div>
    </div>
  );
}
