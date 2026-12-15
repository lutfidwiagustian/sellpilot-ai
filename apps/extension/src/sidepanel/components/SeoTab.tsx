import { useState } from 'react';
import {
  LANGUAGE_OPTIONS,
  PLATFORM_RULES,
  evaluateTags,
  evaluateTitleLength,
  type LanguagePreference,
  type MvpPlatformId,
  type QuotaSnapshot,
  type SeoOptimizeResult
} from '@sellpilot/shared';
import { CopyButton } from './CopyButton.js';
import { ApiHttpError, streamSeoOptimization, type ApiAuthHeadersInput } from '../lib/api-client.js';
import type { ExtractedListingContext } from '../../content/types.js';

interface SeoTabProps {
  platform: MvpPlatformId;
  onPlatformChange: (p: MvpPlatformId) => void;
  apiCtx: ApiAuthHeadersInput;
  supportsProModel: boolean;
  onReadTab: () => Promise<ExtractedListingContext | null>;
  tabHint: string | null;
  onQuotaUpdated: (q: QuotaSnapshot) => void;
  onQuotaExceeded: () => void;
}

export function SeoTab({
  platform,
  onPlatformChange,
  apiCtx,
  supportsProModel,
  onReadTab,
  tabHint,
  onQuotaUpdated,
  onQuotaExceeded
}: SeoTabProps) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [tagsText, setTagsText] = useState('');
  const [language, setLanguage] = useState<LanguagePreference>('auto');
  const [preferProModel, setPreferProModel] = useState(false);

  const [readingTab, setReadingTab] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [streamedChars, setStreamedChars] = useState(0);
  const [activeModel, setActiveModel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<SeoOptimizeResult | null>(null);
  const [editedTitles, setEditedTitles] = useState<Record<number, string>>({});

  const rules = PLATFORM_RULES[platform];
  const inputEval = evaluateTitleLength(title, platform);

  async function handleReadClick() {
    setReadingTab(true);
    setError(null);
    try {
      const extracted = await onReadTab();
      if (extracted) {
        onPlatformChange(extracted.platform);
        if (extracted.title) setTitle(extracted.title);
        if (extracted.description) setDescription(extracted.description);
        if (extracted.tags.length > 0) setTagsText(extracted.tags.join(', '));
      }
    } finally {
      setReadingTab(false);
    }
  }

  async function handleOptimize(e: React.FormEvent) {
    e.preventDefault();
    if (title.trim().length < 2) {
      setError('Enter or extract a product title (at least 2 characters).');
      return;
    }

    setStreaming(true);
    setStreamedChars(0);
    setError(null);
    setEditedTitles({});

    const parsedTags = tagsText
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 20);

    try {
      await streamSeoOptimization(
        apiCtx,
        {
          platform,
          title: title.trim(),
          description: description.trim(),
          tags: parsedTags,
          language,
          preferProModel: supportsProModel && preferProModel
        },
        {
          onMeta: (modelUsed) => setActiveModel(modelUsed),
          onChunk: (_delta, totalChars) => setStreamedChars(totalChars),
          onDone: (payload) => {
            setResult(payload.result);
            setActiveModel(payload.modelUsed);
            onQuotaUpdated(payload.quota);
          }
        }
      );
    } catch (err) {
      if (err instanceof ApiHttpError && err.status === 402) {
        if (err.quota) onQuotaUpdated(err.quota);
        onQuotaExceeded();
      } else {
        setError(err instanceof Error ? err.message : 'Failed to generate SEO optimization.');
      }
    } finally {
      setStreaming(false);
    }
  }

  const formattedDescription = result
    ? [
        result.description.hook,
        '',
        ...result.description.bullets.map((b) => `• ${b}`),
        ...(result.description.closingNote ? ['', result.description.closingNote] : [])
      ].join('\n')
    : '';

  const tagsEval = result ? evaluateTags(result.tags, platform) : null;

  return (
    <div className="space-y-3 p-3">
      {/* Platform + User-Initiated DOM Reader Bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="inline-flex rounded border border-slate-300 bg-white p-0.5 text-xs">
          <button
            type="button"
            onClick={() => onPlatformChange('etsy')}
            className={`rounded px-2.5 py-1 font-medium ${
              platform === 'etsy' ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-50'
            }`}
          >
            Etsy (≤140)
          </button>
          <button
            type="button"
            onClick={() => onPlatformChange('shopee')}
            className={`rounded px-2.5 py-1 font-medium ${
              platform === 'shopee' ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-50'
            }`}
          >
            Shopee (100–255)
          </button>
        </div>

        <button
          type="button"
          onClick={() => void handleReadClick()}
          disabled={readingTab}
          className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
        >
          {readingTab ? 'Reading...' : 'Read Active Tab'}
        </button>
      </div>

      {tabHint && (
        <div className="rounded border border-slate-200 bg-white px-2.5 py-2 text-[11px] leading-relaxed text-slate-600">
          {tabHint}
        </div>
      )}

      {/* Input Context Form */}
      <form onSubmit={(e) => void handleOptimize(e)} className="space-y-2.5 rounded-md border border-slate-200 bg-white p-3">
        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="sp-seo-title" className="text-xs font-semibold text-slate-800">
              Current Title / Product Draft
            </label>
            <span
              className={`text-[11px] font-medium ${
                inputEval.status === 'over_limit'
                  ? 'text-rose-700'
                  : inputEval.status === 'optimal'
                    ? 'text-emerald-700'
                    : 'text-slate-500'
              }`}
            >
              {inputEval.charCount} / {rules.titleMaxChars} chars
            </span>
          </div>
          <textarea
            id="sp-seo-title"
            rows={2}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={
              platform === 'etsy'
                ? 'e.g. Handmade Minimalist Leather Card Wallet'
                : 'Contoh: Tas Selempang Wanita Kulit Sintetis Anti Air'
            }
            className="mt-1 w-full resize-none rounded border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="sp-seo-desc" className="block text-xs font-medium text-slate-700">
            Key Details / Raw Description (optional)
          </label>
          <textarea
            id="sp-seo-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder={
              platform === 'etsy'
                ? 'Materials, dimensions, personalization, occasion...'
                : 'Bahan, ukuran, keunggulan utama, kelengkapan paket...'
            }
            className="mt-1 w-full resize-y rounded border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label htmlFor="sp-seo-tags" className="block text-[11px] font-medium text-slate-700">
              Existing Tags (optional)
            </label>
            <input
              id="sp-seo-tags"
              type="text"
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
              placeholder={
                platform === 'etsy' ? 'leather wallet, gift' : 'tas kerja, motor'
              }
              className="mt-1 w-full rounded border border-slate-300 px-2 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="sp-seo-lang" className="block text-[11px] font-medium text-slate-700">
              Output Language
            </label>
            <select
              id="sp-seo-lang"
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

        <div className="flex items-center justify-between pt-0.5">
          <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600">
            <input
              type="checkbox"
              checked={supportsProModel && preferProModel}
              disabled={!supportsProModel}
              onChange={(e) => setPreferProModel(e.target.checked)}
              className="rounded border-slate-300"
            />
            <span>
              Pro Model (3.1){!supportsProModel ? ' · Pro only' : ''}
            </span>
          </label>

          <button
            type="submit"
            disabled={streaming}
            className="rounded bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
          >
            {streaming ? 'Optimizing...' : 'Optimize Listing'}
          </button>
        </div>
      </form>

      {/* Streaming Skeleton / Progress */}
      {streaming && (
        <div className="rounded-md border border-slate-200 bg-white p-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-slate-800">Generating SEO pack...</span>
            <span className="font-mono text-[11px] text-slate-500">{streamedChars} chars</span>
          </div>
          <div className="mt-2 space-y-2">
            <div className="h-3 w-4/5 animate-pulse rounded bg-slate-200" />
            <div className="h-3 w-full animate-pulse rounded bg-slate-100" />
            <div className="h-3 w-2/3 animate-pulse rounded bg-slate-200" />
          </div>
        </div>
      )}

      {/* Actionable Error State */}
      {error && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          {error}
        </div>
      )}

      {/* Structured SEO Output */}
      {result && !streaming && (
        <div className="space-y-3">
          {/* 3 SEO Titles with Real-Time Character Counters */}
          <section className="space-y-2 rounded-md border border-slate-200 bg-white p-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                3 SEO Title Options
              </h2>
              {activeModel && (
                <span className="font-mono text-[10px] text-slate-400">{activeModel}</span>
              )}
            </div>

            {result.titles.map((item, idx) => {
              const currentTitle = editedTitles[idx] ?? item.title;
              const evalInfo = evaluateTitleLength(currentTitle, platform);
              const badgeColor =
                evalInfo.status === 'over_limit'
                  ? 'bg-rose-50 text-rose-700 border-rose-200'
                  : evalInfo.status === 'optimal'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200';

              return (
                <div key={idx} className="rounded border border-slate-200 bg-slate-50 p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-[11px] font-semibold text-slate-700">
                      #{idx + 1} · {item.angle}
                    </span>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <span className={`rounded border px-1.5 py-0.5 text-[10px] font-medium ${badgeColor}`}>
                        {evalInfo.charCount} / {rules.titleMaxChars} chars
                      </span>
                      <CopyButton text={currentTitle} />
                    </div>
                  </div>
                  <textarea
                    rows={2}
                    aria-label={`SEO Title Option ${idx + 1}`}
                    value={currentTitle}
                    onChange={(e) =>
                      setEditedTitles((prev) => ({ ...prev, [idx]: e.target.value }))
                    }
                    className="mt-1.5 w-full resize-none rounded border border-slate-200 bg-white px-2 py-1.5 text-xs leading-snug text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>
              );
            })}
          </section>

          {/* 13 Long-Tail Tags */}
          <section className="rounded-md border border-slate-200 bg-white p-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                  13 Long-Tail Tags
                </h2>
                <p className="text-[11px] text-slate-500">
                  {platform === 'etsy' ? 'Max 20 chars per Etsy tag' : 'Kata kunci pencarian panjang'}
                </p>
              </div>
              <CopyButton text={result.tags.join(', ')} label="Copy All 13" />
            </div>

            <div className="mt-2 flex flex-wrap gap-1.5">
              {(tagsEval?.items ?? []).map((tagItem, i) => (
                <span
                  key={i}
                  className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[11px] ${
                    tagItem.isOverLimit
                      ? 'border-rose-300 bg-rose-50 text-rose-800'
                      : 'border-slate-200 bg-slate-50 text-slate-800'
                  }`}
                >
                  <span>{tagItem.tag}</span>
                  <span className="text-[10px] text-slate-400">({tagItem.charCount})</span>
                </span>
              ))}
            </div>
          </section>

          {/* Structured Description + Bullet Points */}
          <section className="rounded-md border border-slate-200 bg-white p-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                Structured Description
              </h2>
              <CopyButton text={formattedDescription} label="Copy Description" />
            </div>

            <div className="mt-2 space-y-2 rounded border border-slate-200 bg-slate-50 p-2.5 text-xs leading-relaxed text-slate-800">
              <p>{result.description.hook}</p>
              <ul className="list-disc space-y-1 pl-4">
                {result.description.bullets.map((b, idx) => (
                  <li key={idx}>{b}</li>
                ))}
              </ul>
              {result.description.closingNote && (
                <p className="text-slate-600">{result.description.closingNote}</p>
              )}
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
