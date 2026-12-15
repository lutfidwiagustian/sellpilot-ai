import { QUOTA_LIMITS, isPaidProPlan, type QuotaSnapshot } from '@sellpilot/shared';

interface HeaderQuotaProps {
  quota: QuotaSnapshot | null;
  userEmail: string | null;
  onOpenAuth: () => void;
  onOpenPaywall: () => void;
  onOpenBrandVoice: () => void;
  onSignOut: () => void;
}

export function HeaderQuota({
  quota,
  userEmail,
  onOpenAuth,
  onOpenPaywall,
  onOpenBrandVoice,
  onSignOut
}: HeaderQuotaProps) {
  const tier = quota?.tier ?? 'anonymous';
  const isPro = isPaidProPlan(tier);
  const isCanceled = quota?.status === 'canceled';
  const limit =
    quota?.quotaLimit ??
    (userEmail ? QUOTA_LIMITS.FREE_LOGIN_MONTHLY : QUOTA_LIMITS.ANONYMOUS_TRIAL_TOTAL);
  const remaining = quota?.quotaRemaining ?? limit;
  const lowQuota = remaining <= 1;

  const tierBadge = isPro
    ? tier === 'shop_usd'
      ? 'SHOP PRO'
      : 'PRO'
    : quota?.authenticated
      ? 'FREE 20'
      : 'TRIAL';

  return (
    <header className="border-b border-slate-200 bg-white px-3 py-2.5">
      <div className="flex items-center justify-between gap-1.5">
        <div className="flex min-w-0 items-center gap-1.5">
          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded bg-slate-900 text-xs font-bold text-white">
            SP
          </span>
          <div className="min-w-0">
            <div className="flex items-center gap-1">
              <h1 className="truncate text-sm font-semibold text-slate-900">SellPilot AI</h1>
              <span
                className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-semibold tracking-wide ${
                  isPro
                    ? isCanceled
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-emerald-100 text-emerald-800'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {isPro && isCanceled ? `${tierBadge} · END` : tierBadge}
              </span>
            </div>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          <button
            type="button"
            onClick={onOpenBrandVoice}
            title="Brand Voice Memory"
            className="rounded border border-slate-200 bg-white px-1.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50"
          >
            Voice
          </button>

          {!quota?.authenticated ? (
            <button
              type="button"
              onClick={onOpenAuth}
              className="rounded border border-slate-300 bg-white px-2 py-1 text-[11px] font-medium text-slate-800 hover:bg-slate-50"
            >
              Sign in (+15)
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignOut}
              title={`Sign out (${userEmail ?? 'Account'})`}
              className="max-w-[78px] truncate rounded border border-slate-200 px-1.5 py-1 text-[11px] text-slate-600 hover:bg-slate-50"
            >
              {userEmail?.split('@')[0] ?? 'Account'}
            </button>
          )}

          <button
            type="button"
            onClick={onOpenPaywall}
            className={`rounded px-2 py-1 text-[11px] font-medium ${
              isPro
                ? 'border border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100'
                : 'bg-slate-900 text-white hover:bg-slate-800'
            }`}
          >
            {isPro ? 'Plan' : 'Pro'}
          </button>
        </div>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 rounded border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs">
        <span className="truncate text-slate-600">
          {quota?.authenticated
            ? isPro && isCanceled
              ? 'Canceled (active until cycle end):'
              : 'Monthly quota:'
            : 'Free trial (no login):'}
        </span>
        <span
          className={`shrink-0 font-semibold ${
            remaining === 0
              ? 'text-rose-700'
              : lowQuota
                ? 'text-amber-700'
                : 'text-slate-900'
          }`}
        >
          {remaining} / {limit} left
        </span>
      </div>
    </header>
  );
}
