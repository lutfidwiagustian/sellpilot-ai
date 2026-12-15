import { useEffect, useState } from 'react';
import type { BrandProfile } from '@sellpilot/shared';
import {
  fetchBrandProfile,
  saveBrandProfile,
  type ApiAuthHeadersInput
} from '../lib/api-client.js';

interface BrandVoiceSheetProps {
  open: boolean;
  supportsBrandVoice: boolean;
  apiCtx: ApiAuthHeadersInput;
  onClose: () => void;
  onOpenPaywall: () => void;
}

const DEFAULT_PROFILE: BrandProfile = {
  shopName: '',
  tonePreference: 'friendly',
  returnPolicySummary: '',
  customInstructions: ''
};

export function BrandVoiceSheet({
  open,
  supportsBrandVoice,
  apiCtx,
  onClose,
  onOpenPaywall
}: BrandVoiceSheetProps) {
  const [profile, setProfile] = useState<BrandProfile>(DEFAULT_PROFILE);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !supportsBrandVoice) return;
    let cancelled = false;

    async function loadProfile() {
      setLoading(true);
      setError(null);
      setSavedNotice(false);
      try {
        const res = await fetchBrandProfile(apiCtx);
        if (!cancelled) {
          setProfile(res.profile);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Unable to load Brand Voice settings right now.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadProfile();
    return () => {
      cancelled = true;
    };
  }, [open, supportsBrandVoice, apiCtx.apiBaseUrl, apiCtx.authToken, apiCtx.deviceId]);

  if (!open) return null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedNotice(false);
    try {
      const res = await saveBrandProfile(apiCtx, {
        shopName: profile.shopName.trim(),
        tonePreference: profile.tonePreference,
        returnPolicySummary: profile.returnPolicySummary.trim(),
        customInstructions: profile.customInstructions.trim()
      });
      setProfile(res.profile);
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save Brand Voice settings.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-slate-900/40 p-2 sm:items-center">
      <div className="max-h-[92vh] w-full max-w-sm overflow-y-auto rounded-lg border border-slate-200 bg-white p-4 shadow-lg">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Brand Voice Memory</h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Keep your shop name, tone, and return rules consistent across listings and replies.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Brand Voice"
            className="rounded px-1.5 py-0.5 text-xs text-slate-500 hover:bg-slate-100"
          >
            ✕
          </button>
        </div>

        {!supportsBrandVoice ? (
          <div className="mt-3 space-y-3 rounded border border-slate-200 bg-slate-50 p-3">
            <p className="text-xs leading-relaxed text-slate-700">
              Brand Voice Memory is included on <strong>SellPilot Pro</strong> and{' '}
              <strong>Shop</strong> plans. Save your store profile once in D1 and apply it
              automatically whenever you optimize SEO listings or draft buyer review replies:
            </p>
            <ul className="space-y-1 text-xs text-slate-700">
              <li>• Official shop name & default greeting signature</li>
              <li>• Preferred seller tone (Friendly, Professional, or Empathetic)</li>
              <li>• Return, warranty & shipping policy guardrails</li>
              <li>• Custom phrasing rules (words to highlight or avoid)</li>
            </ul>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenPaywall();
              }}
              className="w-full rounded bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              View Pro Plans (1-Click Cancel Anytime)
            </button>
          </div>
        ) : loading ? (
          <div className="mt-4 space-y-2.5 py-3">
            <div className="h-3 w-1/2 animate-pulse rounded bg-slate-200" />
            <div className="h-8 w-full animate-pulse rounded bg-slate-100" />
            <div className="h-16 w-full animate-pulse rounded bg-slate-100" />
          </div>
        ) : (
          <form onSubmit={(e) => void handleSave(e)} className="mt-3 space-y-2.5">
            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="sp-brand-shop" className="text-xs font-medium text-slate-700">
                  Shop Name
                </label>
                <span className="font-mono text-[10px] text-slate-500">
                  {profile.shopName.length} / 100
                </span>
              </div>
              <input
                id="sp-brand-shop"
                type="text"
                maxLength={100}
                value={profile.shopName}
                onChange={(e) => {
                  setSavedNotice(false);
                  setProfile((prev) => ({ ...prev, shopName: e.target.value }));
                }}
                placeholder="e.g. Nusantara Craft Studio"
                className="mt-1 w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="sp-brand-tone" className="block text-xs font-medium text-slate-700">
                Default Tone Preference
              </label>
              <select
                id="sp-brand-tone"
                value={profile.tonePreference}
                onChange={(e) => {
                  setSavedNotice(false);
                  setProfile((prev) => ({
                    ...prev,
                    tonePreference: e.target.value as BrandProfile['tonePreference']
                  }));
                }}
                className="mt-1 w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
              >
                <option value="friendly">Friendly & Warm</option>
                <option value="professional">Professional & Concise</option>
                <option value="empathetic">Empathetic & Solution-First</option>
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="sp-brand-policy" className="text-xs font-medium text-slate-700">
                  Return & Exchange Policy Summary
                </label>
                <span className="font-mono text-[10px] text-slate-500">
                  {profile.returnPolicySummary.length} / 500
                </span>
              </div>
              <textarea
                id="sp-brand-policy"
                rows={2}
                maxLength={500}
                value={profile.returnPolicySummary}
                onChange={(e) => {
                  setSavedNotice(false);
                  setProfile((prev) => ({ ...prev, returnPolicySummary: e.target.value }));
                }}
                placeholder="e.g. Free replacement within 7 days with unboxing video; custom engravings are final sale."
                className="mt-1 w-full resize-y rounded border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="sp-brand-custom" className="text-xs font-medium text-slate-700">
                  Custom Writing Instructions
                </label>
                <span className="font-mono text-[10px] text-slate-500">
                  {profile.customInstructions.length} / 500
                </span>
              </div>
              <textarea
                id="sp-brand-custom"
                rows={2}
                maxLength={500}
                value={profile.customInstructions}
                onChange={(e) => {
                  setSavedNotice(false);
                  setProfile((prev) => ({ ...prev, customInstructions: e.target.value }));
                }}
                placeholder="e.g. Mention handmade solid brass hardware; never promise overnight courier delivery."
                className="mt-1 w-full resize-y rounded border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>

            {error && (
              <div className="rounded border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700">
                {error}
              </div>
            )}

            {savedNotice && (
              <div className="rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs text-emerald-800">
                Saved to Brand Voice Memory. Future outputs will follow this profile.
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="rounded border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Close
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {saving ? 'Saving...' : 'Save Brand Voice'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
