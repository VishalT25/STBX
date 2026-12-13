import { useEffect, useState } from 'react';
import { DocsPage } from './components/DocsPage';
import { DownloadsSection } from './components/DownloadsSection';
import { FeaturesGrid } from './components/FeaturesGrid';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { LegalPage } from './components/LegalPage';
import { Navbar } from './components/Navbar';
import { SupportSection } from './components/SupportSection';
import { getHomeJsonLd, useSeo } from './utils/seo';

function normalizePath(pathname: string): string {
  const trimmed = pathname.replace(/\/+$/, '');
  if (!trimmed || trimmed === '') return '/';
  if (trimmed === '/docs' || trimmed.startsWith('/docs/')) return trimmed;
  if (trimmed === '/legal') return '/legal';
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

  const isHome = currentPath === '/';
  const isLegal = currentPath === '/legal';
  const isDocs = currentPath === '/docs' || currentPath.startsWith('/docs/');
  const guideSlug = currentPath.startsWith('/docs/')
    ? currentPath.slice('/docs/'.length)
    : undefined;

  useSeo(
    isLegal
      ? {
          title: 'Legal Disclaimer & Terms of Use | STBX',
          description:
            'STBX legal disclaimer, neutral media player terms of use, DMCA policy, and limitation of liability.',
          path: '/legal',
          enabled: true,
        }
      : {
          title: 'STBX - Stalker & Ministra IPTV Player for iPhone, iPad, Mac, Windows & Linux',
          description:
            'STBX is a free Stalker and Ministra IPTV portal player for iPhone and iPad (coming soon to the App Store), macOS, Windows and Linux, with a TV guide, subtitles and AirPlay. Bring your own provider.',
          path: '/',
          jsonLd: getHomeJsonLd(),
          enabled: isHome,
        }
  );

  return (
    <div className="flex min-h-screen flex-col bg-[#0d0c0e] text-[#f5f5f7]">
      <Navbar currentPath={isDocs ? '/docs' : currentPath} onNavigate={navigate} />
      <main className="flex-1">
        {isDocs && <DocsPage onNavigate={navigate} guideSlug={guideSlug} />}
        {isLegal && <LegalPage onNavigate={navigate} />}
        {isHome && (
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
