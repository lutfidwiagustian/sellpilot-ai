import { useEffect, useState } from 'react';
import { Navbar } from './components/Navbar.js';
import { Footer } from './components/Footer.js';
import { LandingPage } from './pages/LandingPage.js';
import { CheckerToolPage } from './pages/CheckerToolPage.js';
import { DashboardPage } from './pages/DashboardPage.js';
import { PrivacyPage } from './pages/PrivacyPage.js';
import { TermsPage } from './pages/TermsPage.js';

function normalizePath(pathname: string): string {
  const withoutQuery = pathname.split('?')[0] ?? pathname;
  if (withoutQuery.length > 1 && withoutQuery.endsWith('/')) {
    return withoutQuery.slice(0, -1);
  }
  return withoutQuery || '/';
}

export function App() {
  const [currentPath, setCurrentPath] = useState<string>(() => {
    const initialPath = normalizePath(window.location.pathname);
    const params = new URLSearchParams(window.location.search);
    if (initialPath === '/' && params.get('billing') === 'success') {
      return '/dashboard';
    }
    return initialPath;
  });

  useEffect(() => {
    function handlePopState() {
      setCurrentPath(normalizePath(window.location.pathname));
    }
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  function navigate(nextTarget: string) {
    const [rawPath = '/', rawQuery] = nextTarget.split('?');
    const normalized = normalizePath(rawPath);
    const fullUrl = rawQuery ? `${normalized}?${rawQuery}` : normalized;

    if (fullUrl !== `${window.location.pathname}${window.location.search}`) {
      window.history.pushState({}, '', fullUrl);
      setCurrentPath(normalized);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <Navbar currentPath={currentPath} onNavigate={navigate} />

      <main className="flex-1">
        {currentPath === '/dashboard' ? (
          <DashboardPage onNavigate={navigate} />
        ) : currentPath === '/tools/title-tag-checker' ? (
          <CheckerToolPage onNavigate={navigate} />
        ) : currentPath === '/privacy' ? (
          <PrivacyPage />
        ) : currentPath === '/terms' ? (
          <TermsPage />
        ) : (
          <LandingPage onNavigate={navigate} />
        )}
      </main>

      <Footer onNavigate={navigate} />
    </div>
  );
}
