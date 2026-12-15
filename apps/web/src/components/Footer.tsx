interface FooterProps {
  onNavigate: (path: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  function handleNav(e: React.MouseEvent<HTMLAnchorElement>, path: string) {
    e.preventDefault();
    onNavigate(path);
  }

  return (
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-4 px-4 py-8 text-sm text-slate-600 sm:flex-row sm:items-center">
        <div>
          <p className="font-semibold text-slate-900">
            SellPilot AI — Listing SEO &amp; Review Reply Copilot
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Independent seller copilot for Etsy &amp; Shopee. Not affiliated with or endorsed by Etsy, Inc. or Shopee.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs font-medium">
          <a
            href="/dashboard"
            onClick={(e) => handleNav(e, '/dashboard')}
            className="hover:text-slate-900"
          >
            Web Copilot &amp; Quota Dashboard
          </a>
          <a
            href="/tools/title-tag-checker"
            onClick={(e) => handleNav(e, '/tools/title-tag-checker')}
            className="hover:text-slate-900"
          >
            Free Title &amp; Tag Checker
          </a>
          <a
            href="/privacy"
            onClick={(e) => handleNav(e, '/privacy')}
            className="hover:text-slate-900"
          >
            Privacy Policy
          </a>
          <a
            href="/terms"
            onClick={(e) => handleNav(e, '/terms')}
            className="hover:text-slate-900"
          >
            Terms of Service
          </a>
        </div>
      </div>
    </footer>
  );
}
