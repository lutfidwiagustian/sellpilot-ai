import { useState } from 'react';
import type { FeedbackSubmissionRequest, MvpPlatformId } from '@sellpilot/shared';
import { submitSellerFeedback, type ApiAuthHeadersInput } from '../lib/api-client.js';

type FeedbackCategory = NonNullable<FeedbackSubmissionRequest['category']>;

interface FeedbackSheetProps {
  open: boolean;
  platform: MvpPlatformId;
  activeTab: 'seo' | 'reply';
  apiCtx: ApiAuthHeadersInput;
  onClose: () => void;
}

const CATEGORY_OPTIONS: ReadonlyArray<{ value: FeedbackCategory; label: string }> = [
  { value: 'feature_request', label: 'Feature Request' },
  { value: 'bug_report', label: 'Bug' },
  { value: 'pricing', label: 'Pricing' },
  { value: 'general', label: 'General' }
];

export function FeedbackSheet({
  open,
  platform,
  activeTab,
  apiCtx,
  onClose
}: FeedbackSheetProps) {
  const [category, setCategory] = useState<FeedbackCategory>('feature_request');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedId, setSubmittedId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  function handleResetAndClose() {
    setSubmittedId(null);
    setError(null);
    onClose();
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = message.trim();
    if (trimmed.length < 3) {
      setError('Please write at least 3 characters.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await submitSellerFeedback(apiCtx, {
        category,
        message: trimmed,
        platformContext: `${platform}:${activeTab}`
      });
      setSubmittedId(res.id || 'ok');
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send feedback right now.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-slate-900/40 p-2 sm:items-center">
      <div className="w-full max-w-sm rounded-lg border border-slate-200 bg-white p-4 shadow-lg">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">1-Click Seller Feedback</h2>
            <p className="mt-0.5 text-xs text-slate-600">
              Tell us what would save you more time on Etsy or Shopee.
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetAndClose}
            aria-label="Close Feedback"
            className="rounded px-1.5 py-0.5 text-xs text-slate-500 hover:bg-slate-100"
          >
            ✕
          </button>
        </div>

        {submittedId ? (
          <div className="mt-3 space-y-3 rounded border border-emerald-200 bg-emerald-50 p-3">
            <p className="text-xs font-medium text-emerald-900">
              Thank you — your feedback was logged directly for the product team.
            </p>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setSubmittedId(null)}
                className="rounded border border-emerald-300 bg-white px-2.5 py-1 text-xs font-medium text-emerald-900 hover:bg-emerald-100"
              >
                Send Another
              </button>
              <button
                type="button"
                onClick={handleResetAndClose}
                className="rounded bg-slate-900 px-3 py-1 text-xs font-semibold text-white hover:bg-slate-800"
              >
                Done
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="mt-3 space-y-2.5">
            <div>
              <span className="block text-xs font-medium text-slate-700">Category</span>
              <div className="mt-1 grid grid-cols-2 gap-1.5">
                {CATEGORY_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setCategory(opt.value)}
                    className={`rounded border px-2 py-1.5 text-left text-xs font-medium ${
                      category === opt.value
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="sp-feedback-msg" className="text-xs font-medium text-slate-700">
                  Your Note
                </label>
                <span className="font-mono text-[10px] text-slate-500">
                  {message.length} / 1000
                </span>
              </div>
              <textarea
                id="sp-feedback-msg"
                rows={3}
                maxLength={1000}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="What worked well, broke, or felt missing?"
                className="mt-1 w-full resize-y rounded border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
              />
            </div>

            {error && (
              <div className="rounded border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-xs text-rose-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {submitting ? 'Sending...' : 'Send Feedback'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
