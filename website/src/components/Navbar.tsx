import { useState } from 'react';
import { Coffee, Download, Menu, X } from 'lucide-react';
import { SITE } from '../config/site';
import { StbxLogo } from './StbxLogo';

interface NavbarProps {
  currentPath: string;
  onNavigate: (path: string) => void;
}

export function Navbar({ currentPath, onNavigate }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  const handleHashLink = (hash: string) => {
    setMobileOpen(false);
    if (currentPath !== '/') {
      onNavigate('/');
      setTimeout(() => {
        document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    } else {
      document.getElementById(hash)?.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const handleRoute = (path: string) => {
    setMobileOpen(false);
    onNavigate(path);
  };

  return (
    <header className="sticky top-0 z-50 border-b border-white/[0.08] bg-[#0d0c0e]/75 backdrop-blur-2xl">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
        <button
          type="button"
          onClick={() => handleRoute('/')}
          className="flex items-center gap-2.5 rounded-full py-1 pr-2 transition-opacity hover:opacity-90"
        >
          <StbxLogo size={30} className="shrink-0" />
          <span className="font-display text-lg font-bold tracking-[-0.02em] text-[#f5f5f7]">
            {SITE.name}
          </span>
        </button>

        <nav className="hidden items-center gap-7 md:flex" aria-label="Primary">
          <button
            type="button"
            onClick={() => handleHashLink('features')}
            className="text-sm font-medium text-[#86868b] transition-colors duration-200 hover:text-[#f5f5f7]"
          >
            Features
          </button>
          <button
            type="button"
            onClick={() => handleHashLink('download')}
            className="text-sm font-medium text-[#86868b] transition-colors duration-200 hover:text-[#f5f5f7]"
          >
            Download
          </button>
          <button
            type="button"
            onClick={() => handleRoute('/docs')}
            className={`text-sm font-medium transition-colors duration-200 ${
              currentPath === '/docs'
                ? 'text-[#f5f5f7]'
                : 'text-[#86868b] hover:text-[#f5f5f7]'
            }`}
          >
            Docs
          </button>
          <button
            type="button"
            onClick={() => handleRoute('/legal')}
            className={`text-sm font-medium transition-colors duration-200 ${
              currentPath === '/legal'
                ? 'text-[#f5f5f7]'
                : 'text-[#86868b] hover:text-[#f5f5f7]'
            }`}
          >
            Legal
          </button>
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          <a
            href={SITE.supportUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.04] px-3.5 py-1.5 text-xs font-medium text-[#f5f5f7] transition-all duration-200 hover:border-white/[0.14] hover:bg-white/[0.08] active:scale-[0.98]"
          >
            <Coffee className="h-3.5 w-3.5 text-[#fb7185]" />
            <span>Buy Me a Coffee</span>
          </a>
          <button
            type="button"
            onClick={() => handleHashLink('download')}
            className="inline-flex items-center gap-1.5 rounded-full bg-[#e11d48] px-4 py-1.5 text-xs font-medium text-[#f5f5f7] transition-all duration-200 hover:bg-[#be123c] active:scale-[0.98]"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.08] bg-white/[0.04] text-[#f5f5f7] transition-colors hover:bg-white/[0.08] md:hidden"
          aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-white/[0.08] bg-[#141316]/95 px-4 pb-5 pt-3 backdrop-blur-2xl md:hidden">
          <nav className="flex flex-col gap-1" aria-label="Mobile">
            <button
              type="button"
              onClick={() => handleHashLink('features')}
              className="rounded-xl px-3 py-2.5 text-left text-sm font-medium text-[#86868b] transition-colors hover:bg-white/[0.06] hover:text-[#f5f5f7]"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => handleHashLink('download')}
              className="rounded-xl px-3 py-2.5 text-left text-sm font-medium text-[#86868b] transition-colors hover:bg-white/[0.06] hover:text-[#f5f5f7]"
            >
              Download
            </button>
            <button
              type="button"
              onClick={() => handleRoute('/docs')}
              className="rounded-xl px-3 py-2.5 text-left text-sm font-medium text-[#86868b] transition-colors hover:bg-white/[0.06] hover:text-[#f5f5f7]"
            >
              Docs
            </button>
            <button
              type="button"
              onClick={() => handleRoute('/legal')}
              className="rounded-xl px-3 py-2.5 text-left text-sm font-medium text-[#86868b] transition-colors hover:bg-white/[0.06] hover:text-[#f5f5f7]"
            >
              Legal
            </button>
          </nav>
          <div className="mt-4 flex flex-col gap-2.5 border-t border-white/[0.08] pt-4">
            <button
              type="button"
              onClick={() => handleHashLink('download')}
              className="inline-flex items-center justify-center gap-2 rounded-full bg-[#e11d48] px-5 py-2.5 text-sm font-medium text-[#f5f5f7] transition-all hover:bg-[#be123c] active:scale-[0.98]"
            >
              <Download className="h-4 w-4" />
              <span>Download Free</span>
            </button>
            <a
              href={SITE.supportUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.04] px-5 py-2.5 text-sm font-medium text-[#f5f5f7] transition-all hover:bg-white/[0.08] active:scale-[0.98]"
            >
              <Coffee className="h-4 w-4 text-[#fb7185]" />
              <span>Buy Me a Coffee</span>
            </a>
          </div>
        </div>
      )}
    </header>
  );
}
