import { TitleTagChecker } from '../components/TitleTagChecker.js';

interface CheckerToolPageProps {
  onNavigate?: (path: string) => void;
}

export function CheckerToolPage({ onNavigate }: CheckerToolPageProps = {}) {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="max-w-2xl">
        <span className="inline-block rounded border border-slate-300 bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-700">
          100% Free Seller Utility · No Login Required
        </span>
        <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
          Etsy &amp; Shopee Title and Tag Length Checker
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Validate your Etsy 140-character listing titles, 13 tags (20-character limit each), and
          Shopee 100–255 character search titles in real time before publishing.
        </p>
      </div>

      <div className="mt-6">
        <TitleTagChecker onNavigate={onNavigate} />
      </div>
    </div>
  );
}
