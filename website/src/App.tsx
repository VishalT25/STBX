import { useEffect, useState } from 'react';
import { DocsPage } from './components/DocsPage';
import { DownloadsSection } from './components/DownloadsSection';
import { FeaturesGrid } from './components/FeaturesGrid';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { LegalPage } from './components/LegalPage';
import { Navbar } from './components/Navbar';
import { SupportSection } from './components/SupportSection';

function normalizePath(pathname: string): string {
  if (pathname === '/docs' || pathname === '/docs/') return '/docs';
  if (pathname === '/legal' || pathname === '/legal/') return '/legal';
  return '/';
}

export default function App() {
  const [currentPath, setCurrentPath] = useState<string>(() =>
    normalizePath(window.location.pathname)
  );

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(normalizePath(window.location.pathname));
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (path: string) => {
    const target = normalizePath(path);
    if (target !== currentPath) {
      window.history.pushState({}, '', target);
      setCurrentPath(target);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#0d0c0e] text-[#f5f5f7]">
      <Navbar currentPath={currentPath} onNavigate={navigate} />
      <main className="flex-1">
        {currentPath === '/docs' && <DocsPage onNavigate={navigate} />}
        {currentPath === '/legal' && <LegalPage onNavigate={navigate} />}
        {currentPath === '/' && (
          <>
            <HeroSection />
            <FeaturesGrid />
            <DownloadsSection />
            <SupportSection />
          </>
        )}
      </main>
      <Footer onNavigate={navigate} />
    </div>
  );
}
