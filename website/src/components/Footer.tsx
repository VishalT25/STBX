import { SITE } from '../config/site';
import { GUIDES } from '../data/guides';
import { StbxLogo } from './StbxLogo';

interface FooterProps {
  onNavigate: (path: string) => void;
}

export function Footer({ onNavigate }: FooterProps) {
  return (
    <footer className="border-t border-white/[0.08] bg-[#0d0c0e] py-12">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-center">
          <div className="flex items-center gap-3">
            <StbxLogo size={28} />
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display text-base font-bold text-[#f5f5f7]">
                  {SITE.name}
                </span>
                <span className="font-mono text-xs text-white/40">v{SITE.version}</span>
              </div>
              <p className="text-xs text-[#86868b]">{SITE.tagline}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-[#86868b]">
            <button
              type="button"
              onClick={() => onNavigate('/')}
              className="transition-colors hover:text-[#f5f5f7]"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/docs')}
              className="transition-colors hover:text-[#f5f5f7]"
            >
              Documentation
            </button>
            <button
              type="button"
              onClick={() => onNavigate('/legal')}
              className="transition-colors hover:text-[#f5f5f7]"
            >
              Legal &amp; Terms
            </button>
            <a
              href={SITE.githubReleasesUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-[#f5f5f7]"
            >
              Releases
            </a>
            <a
              href={SITE.supportUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="transition-colors hover:text-[#f5f5f7]"
            >
              Buy Me a Coffee
            </a>
          </div>
        </div>

        {/* Guide Links for Search Discovery */}
        <div className="mt-8 border-t border-white/[0.06] pt-6">
          <div className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-white/30">
            Guides
          </div>
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-xs text-[#86868b]">
            {GUIDES.map((g) => (
              <button
                key={g.slug}
                type="button"
                onClick={() => onNavigate(`/docs/${g.slug}`)}
                className="transition-colors hover:text-[#f5f5f7]"
              >
                {g.shortTitle}
              </button>
            ))}
          </div>
        </div>

        <div className="mt-6 flex flex-col justify-between gap-3 border-t border-white/[0.06] pt-6 text-xs text-white/40 sm:flex-row sm:items-center">
          <p>
            STBX is strictly a client-side media player. It does not host, provide, index, or sell
            any streams, channels, or subscriptions.{' '}
            <button
              type="button"
              onClick={() => onNavigate('/legal')}
              className="text-white/60 underline decoration-white/20 underline-offset-4 hover:text-[#f5f5f7]"
            >
              Legal &amp; DMCA Policy
            </button>
          </p>
          <p className="shrink-0">© {new Date().getFullYear()} STBX</p>
        </div>
      </div>
    </footer>
  );
}
