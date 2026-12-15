interface NavbarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export function Navbar({ currentPath, onNavigate }: NavbarProps) {
  function handleNav(e: React.MouseEvent<HTMLAnchorElement>, path: string) {
    e.preventDefault();
    onNavigate(path);
  }

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5">
        <a
          href="/"
          onClick={(e) => handleNav(e, '/')}
          className="flex items-center gap-2.5 text-slate-900"
        >
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-slate-900 text-xs font-bold text-white">
            SP
          </span>
          <span className="text-base font-bold tracking-tight">SellPilot AI</span>
        </a>

        <nav className="flex flex-wrap items-center gap-4 text-sm font-medium text-slate-600 sm:gap-5">
          <a
            href="/"
            onClick={(e) => handleNav(e, '/')}
            className={currentPath === '/' ? 'text-slate-900' : 'hover:text-slate-900'}
          >
            Product
          </a>
          <a
            href="/tools/title-tag-checker"
            onClick={(e) => handleNav(e, '/tools/title-tag-checker')}
            className={
              currentPath === '/tools/title-tag-checker'
                ? 'text-slate-900'
                : 'hover:text-slate-900'
            }
          >
            Free SEO Checker
          </a>
          <a
            href="/dashboard"
            onClick={(e) => handleNav(e, '/dashboard')}
            className={
              currentPath === '/dashboard'
                ? 'rounded-md bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white'
                : 'rounded-md border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100'
            }
          >
            Web Copilot &amp; Quota Dashboard
          </a>
          <a
            href="/privacy"
            onClick={(e) => handleNav(e, '/privacy')}
            className={currentPath === '/privacy' ? 'text-slate-900' : 'hover:text-slate-900'}
          >
            Privacy
          </a>
          <a
            href="/terms"
            onClick={(e) => handleNav(e, '/terms')}
            className={currentPath === '/terms' ? 'text-slate-900' : 'hover:text-slate-900'}
          >
            Terms
          </a>
        </nav>
      </div>
    </header>
  );
}
