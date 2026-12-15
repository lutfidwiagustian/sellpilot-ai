import { useState } from 'react';
import {
  PLATFORM_RULES,
  evaluateTags,
  evaluateTitleLength,
  type MvpPlatformId
} from '@sellpilot/shared';

interface TitleTagCheckerProps {
  onNavigate?: (path: string) => void;
}

export function TitleTagChecker({ onNavigate }: TitleTagCheckerProps = {}) {
  const [platform, setPlatform] = useState<MvpPlatformId>('etsy');
  const [title, setTitle] = useState(
    'Personalized Minimalist Leather Wallet, Slim Full Grain Card Holder, Custom Monogram Gift for Him'
  );
  const [tagsRaw, setTagsRaw] = useState(
    'leather card holder, minimalist wallet, slim pocket wallet, personalized wallet, custom gift for him, full grain leather, groomsmen gift idea'
  );
  const [copiedField, setCopiedField] = useState<'title' | 'tags' | null>(null);

  const rules = PLATFORM_RULES[platform];
  const titleEval = evaluateTitleLength(title, platform);
  const tagList = tagsRaw
    .split(/,|\n/)
    .map((t) => t.trim())
    .filter(Boolean);
  const tagsEval = evaluateTags(tagList, platform);

  function switchPlatformPreset(next: MvpPlatformId) {
    setPlatform(next);
    if (next === 'shopee') {
      setTitle(
        'Tas Selempang Wanita Kulit Sintetis Premium Anti Air Sling Bag Minimalis Kerja Kuliah Muat Banyak Terbaru'
      );
      setTagsRaw(
        'tas selempang wanita, sling bag minimalis, tas bahu anti air, tas kerja wanita, tas kuliah muat banyak, tas kulit sintetis'
      );
    } else {
      setTitle(
        'Personalized Minimalist Leather Wallet, Slim Full Grain Card Holder, Custom Monogram Gift for Him'
      );
      setTagsRaw(
        'leather card holder, minimalist wallet, slim pocket wallet, personalized wallet, custom gift for him, full grain leather, groomsmen gift idea'
      );
    }
  }

  async function copyValue(value: string, field: 'title' | 'tags') {
    if (!value) return;
    await navigator.clipboard.writeText(value).catch(() => undefined);
    setCopiedField(field);
    window.setTimeout(() => setCopiedField(null), 1500);
  }

  const titleStatusBadge =
    titleEval.status === 'over_limit'
      ? {
          text: `Over limit by ${Math.abs(titleEval.remainingChars)} chars`,
          cls: 'border-rose-200 bg-rose-50 text-rose-800'
        }
      : titleEval.status === 'optimal'
        ? {
            text: `Optimal range (${rules.titleMinRecommendedChars}–${rules.titleMaxChars} chars)`,
            cls: 'border-emerald-200 bg-emerald-50 text-emerald-800'
          }
        : titleEval.status === 'too_short'
          ? {
              text: `Under recommended ${rules.titleMinRecommendedChars} chars`,
              cls: 'border-amber-200 bg-amber-50 text-amber-800'
            }
          : {
              text: 'Enter a product title',
              cls: 'border-slate-200 bg-slate-100 text-slate-600'
            };

  return (
    <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h3 className="text-base font-semibold text-slate-900">
            Free Title &amp; Tag Length Checker
          </h3>
          <p className="text-xs text-slate-600">
            Powered by the exact validation rules inside the SellPilot AI browser extension.
          </p>
        </div>

        <div className="inline-flex rounded-md border border-slate-300 bg-slate-50 p-0.5 text-xs font-semibold">
          <button
            type="button"
            onClick={() => switchPlatformPreset('etsy')}
            className={`rounded px-3 py-1.5 ${
              platform === 'etsy' ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-white'
            }`}
          >
            Etsy Rules (140 / 13×20)
          </button>
          <button
            type="button"
            onClick={() => switchPlatformPreset('shopee')}
            className={`rounded px-3 py-1.5 ${
              platform === 'shopee' ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-white'
            }`}
          >
            Shopee Rules (100–255)
          </button>
        </div>
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-2">
        {/* Title Checker */}
        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="checker-title" className="text-xs font-semibold text-slate-800">
              Product Title ({rules.label})
            </label>
            <span className="font-mono text-xs font-semibold text-slate-700">
              {titleEval.charCount} / {rules.titleMaxChars} chars
            </span>
          </div>

          <textarea
            id="checker-title"
            rows={4}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />

          <div className="mt-2 flex items-center justify-between gap-2">
            <span className={`rounded border px-2 py-0.5 text-xs font-medium ${titleStatusBadge.cls}`}>
              {titleStatusBadge.text}
            </span>
            <button
              type="button"
              onClick={() => void copyValue(title.trim(), 'title')}
              className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {copiedField === 'title' ? 'Copied' : 'Copy Title'}
            </button>
          </div>
        </div>

        {/* Tags Checker */}
        <div>
          <div className="flex items-center justify-between gap-2">
            <label htmlFor="checker-tags" className="text-xs font-semibold text-slate-800">
              Tags / Long-Tail Keywords (comma or newline separated)
            </label>
            <span
              className={`font-mono text-xs font-semibold ${
                tagsEval.isOverTagCount ? 'text-rose-700' : 'text-slate-700'
              }`}
            >
              {tagsEval.totalTags} / {rules.maxTags} tags
            </span>
          </div>

          <textarea
            id="checker-tags"
            rows={4}
            value={tagsRaw}
            onChange={(e) => setTagsRaw(e.target.value)}
            className="mt-1.5 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
          />

          <div className="mt-2 flex items-center justify-between gap-2">
            <span className="text-xs text-slate-500">
              Max {rules.tagMaxChars} chars per tag
            </span>
            <button
              type="button"
              onClick={() =>
                void copyValue(
                  tagsEval.items.map((i) => i.tag).join(', '),
                  'tags'
                )
              }
              className="rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              {copiedField === 'tags' ? 'Copied' : 'Copy Clean Tags'}
            </button>
          </div>
        </div>
      </div>

      {/* Tag Breakdown Chips */}
      <div className="mt-4 border-t border-slate-100 pt-4">
        <div className="flex flex-wrap gap-1.5">
          {tagsEval.items.map((item, idx) => (
            <span
              key={idx}
              className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-1 text-xs ${
                item.isOverLimit || item.isDuplicate
                  ? 'border-rose-300 bg-rose-50 text-rose-800'
                  : 'border-slate-200 bg-slate-50 text-slate-800'
              }`}
            >
              <span>{item.tag}</span>
              <span className="font-mono text-[11px] text-slate-500">
                {item.charCount}/{item.maxChars}
              </span>
              {item.isDuplicate && (
                <span className="font-semibold text-rose-700">dup</span>
              )}
            </span>
          ))}
        </div>
      </div>

      {/* Post-Check Utility CTA Bar (Blueprint Section 7.4) */}
      <div className="mt-5 flex flex-col justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 p-4 sm:flex-row sm:items-center">
        <div>
          <p className="text-xs font-semibold text-slate-900">
            Need 3 optimized SEO titles + all 13 long-tail tags generated in 1 click?
          </p>
          <p className="mt-0.5 text-xs text-slate-600">
            Use the Chrome / Microsoft Edge Side Panel extension directly on your store tab, or open
            the Web Copy-Paste Copilot (5 free trial actions, zero login).
          </p>
        </div>

        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <a
            href="/dashboard"
            onClick={(e) => {
              if (onNavigate) {
                e.preventDefault();
                onNavigate('/dashboard');
              }
            }}
            className="rounded-md bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Open Web Copilot (/dashboard)
          </a>
          <a
            href="https://chromewebstore.google.com"
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
          >
            Chrome &amp; Edge Side Panel ↗
          </a>
        </div>
      </div>
    </div>
  );
}
