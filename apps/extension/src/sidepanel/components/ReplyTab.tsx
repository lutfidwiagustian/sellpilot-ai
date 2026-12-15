import { useState } from 'react';
import {
  LANGUAGE_OPTIONS,
  type LanguagePreference,
  type MvpPlatformId,
  type QuotaSnapshot,
  type ReplyTone,
  type ReviewReplyResult
} from '@sellpilot/shared';
import { CopyButton } from './CopyButton.js';
import { ApiHttpError, streamReviewReply, type ApiAuthHeadersInput } from '../lib/api-client.js';
import type { ExtractedReviewContext } from '../../content/types.js';

interface ReplyTabProps {
  platform: MvpPlatformId;
  onPlatformChange: (p: MvpPlatformId) => void;
  apiCtx: ApiAuthHeadersInput;
  supportsProModel: boolean;
  onReadReview: () => Promise<ExtractedReviewContext | null>;
  tabHint: string | null;
  onQuotaUpdated: (q: QuotaSnapshot) => void;
  onQuotaExceeded: () => void;
}

export function ReplyTab({
  platform,
  onPlatformChange,
  apiCtx,
  supportsProModel,
  onReadReview,
  tabHint,
  onQuotaUpdated,
  onQuotaExceeded
}: ReplyTabProps) {
  const [rating, setRating] = useState<number>(2);
  const [tone, setTone] = useState<ReplyTone>('empathetic');
  const [language, setLanguage] = useState<LanguagePreference>('auto');
  const [reviewText, setReviewText] = useState('');
  const [buyerName, setBuyerName] = useState('');

  const [readingTab, setReadingTab] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [streamedChars, setStreamedChars] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ReviewReplyResult | null>(null);

  function handleRatingSelect(nextRating: number) {
    setRating(nextRating);
    if (nextRating <= 2) {
      setTone('empathetic');
    } else if (tone === 'empathetic' && nextRating >= 4) {
      setTone('friendly');
    }
  }

  async function handleReadClick() {
    setReadingTab(true);
    setError(null);
    try {
      const extracted = await onReadReview();
      if (extracted) {
        onPlatformChange(extracted.platform);
        handleRatingSelect(extracted.rating);
        setReviewText(extracted.reviewText);
        if (extracted.buyerName) setBuyerName(extracted.buyerName);
      }
    } finally {
      setReadingTab(false);
    }
  }

  async function handleGenerate(e: React.FormEvent) {
    e.preventDefault();
    if (reviewText.trim().length < 2) {
      setError('Paste or extract a buyer review first.');
      return;
    }

    setStreaming(true);
    setStreamedChars(0);
    setError(null);

    try {
      await streamReviewReply(
        apiCtx,
        {
          platform,
          rating,
          reviewText: reviewText.trim(),
          buyerName: buyerName.trim() || undefined,
          tone,
          language,
          preferProModel: supportsProModel
        },
        {
          onChunk: (_delta, totalChars) => setStreamedChars(totalChars),
          onDone: (payload) => {
            setResult(payload.result);
            onQuotaUpdated(payload.quota);
          }
        }
      );
    } catch (err) {
      if (err instanceof ApiHttpError && err.status === 402) {
        if (err.quota) onQuotaUpdated(err.quota);
        onQuotaExceeded();
      } else {
        setError(err instanceof Error ? err.message : 'Failed to generate review replies.');
      }
    } finally {
      setStreaming(false);
    }
  }

  return (
    <div className="space-y-3 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex rounded border border-slate-300 bg-white p-0.5 text-xs">
          <button
            type="button"
            onClick={() => onPlatformChange('etsy')}
            className={`rounded px-2.5 py-1 font-medium ${
              platform === 'etsy' ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-50'
            }`}
          >
            Etsy
          </button>
          <button
            type="button"
            onClick={() => onPlatformChange('shopee')}
            className={`rounded px-2.5 py-1 font-medium ${
              platform === 'shopee' ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-50'
            }`}
          >
            Shopee
          </button>
        </div>

        <button
          type="button"
          onClick={() => void handleReadClick()}
          disabled={readingTab}
          className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
        >
          {readingTab ? 'Reading...' : 'Read Review Tab'}
        </button>
      </div>

      {tabHint && (
        <div className="rounded border border-slate-200 bg-white px-2.5 py-2 text-[11px] leading-relaxed text-slate-600">
          {tabHint}
        </div>
      )}

      <form onSubmit={(e) => void handleGenerate(e)} className="space-y-2.5 rounded-md border border-slate-200 bg-white p-3">
        {/* Star Rating Selector */}
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-800">Buyer Rating</span>
          <div className="flex items-center gap-1">
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => handleRatingSelect(star)}
                className={`rounded border px-2 py-0.5 text-xs font-semibold ${
                  rating === star
                    ? star <= 2
                      ? 'border-rose-700 bg-rose-700 text-white'
                      : 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {star}★
              </button>
            ))}
          </div>
        </div>

        {/* Review Text */}
        <div>
          <label htmlFor="sp-reply-review" className="block text-xs font-medium text-slate-700">
            Buyer Review / Complaint Text
          </label>
          <textarea
            id="sp-reply-review"
            rows={3}
            value={reviewText}
            onChange={(e) => setReviewText(e.target.value)}
            placeholder={
              platform === 'shopee'
                ? 'Contoh: Pengiriman agak lama dan kardus sedikit penyok...'
                : 'e.g. Item arrived later than expected and packaging was dented...'
            }
            className="mt-1 w-full resize-y rounded border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        {/* Tone & Language */}
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="sp-reply-tone" className="block text-[11px] font-medium text-slate-700">
              Reply Tone
            </label>
            <select
              id="sp-reply-tone"
              value={tone}
              onChange={(e) => setTone(e.target.value as ReplyTone)}
              className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              <option value="friendly">Friendly</option>
              <option value="professional">Professional</option>
              <option value="empathetic">Empathetic (1–2★)</option>
            </select>
          </div>

          <div>
            <label htmlFor="sp-reply-lang" className="block text-[11px] font-medium text-slate-700">
              Language
            </label>
            <select
              id="sp-reply-lang"
              value={language}
              onChange={(e) => setLanguage(e.target.value as LanguagePreference)}
              className="mt-1 w-full rounded border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              {LANGUAGE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {rating <= 2 && tone === 'empathetic' && (
          <p className="text-[11px] text-amber-800">
            De-escalation mode active: calm, public-reputation-safe response for 1–2★ reviews.
          </p>
        )}

        <button
          type="submit"
          disabled={streaming}
          className="w-full rounded bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
        >
          {streaming ? 'Drafting 3 Replies...' : 'Draft 3 Reply Options'}
        </button>
      </form>

      {streaming && (
        <div className="rounded-md border border-slate-200 bg-white p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-800">Streaming reply drafts...</span>
            <span className="font-mono text-[11px] text-slate-500">{streamedChars} chars</span>
          </div>
          <div className="mt-2 space-y-2">
            <div className="h-3 w-3/4 animate-pulse rounded bg-slate-200" />
            <div className="h-3 w-full animate-pulse rounded bg-slate-100" />
          </div>
        </div>
      )}

      {error && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          {error}
        </div>
      )}

      {result && !streaming && (
        <section className="space-y-2 rounded-md border border-slate-200 bg-white p-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
              3 Reply Variations
            </h2>
            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium uppercase text-slate-600">
              {result.detectedLanguage}
            </span>
          </div>

          {result.replies.map((option, idx) => (
            <div key={idx} className="rounded border border-slate-200 bg-slate-50 p-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-[11px] font-semibold text-slate-800">
                  {option.toneLabel}
                </span>
                <CopyButton text={option.replyText} />
              </div>
              <p className="mt-1.5 whitespace-pre-line text-xs leading-relaxed text-slate-800">
                {option.replyText}
              </p>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
