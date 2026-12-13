import { ArrowUpRight, Download, Laptop, Monitor, Terminal } from 'lucide-react';
import { PLATFORM_DOWNLOADS, SITE, type PlatformDownload } from '../config/site';

function PlatformIcon({ id }: { id: PlatformDownload['id'] }) {
  if (id === 'macos') return <Laptop className="h-5 w-5" />;
  if (id === 'windows') return <Monitor className="h-5 w-5" />;
  return <Terminal className="h-5 w-5" />;
}

export function DownloadsSection() {
  return (
    <section id="download" className="border-t border-white/[0.08] py-20 sm:py-24">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
          <div className="max-w-xl">
            <h2 className="font-display text-3xl font-bold tracking-[-0.025em] text-[#f5f5f7] sm:text-4xl">
              Download STBX
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#86868b]">
              Free on iPhone, iPad, macOS, Windows, and Linux. No ads, no accounts.
            </p>
          </div>
          <a
            href={SITE.githubReleasesUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 self-start rounded-full border border-white/[0.08] bg-white/[0.04] px-4 py-2 text-xs font-medium text-[#f5f5f7] transition-colors hover:border-white/[0.14] hover:bg-white/[0.08] md:self-auto"
          >
            <span className="font-mono text-white/60">v{SITE.version}</span>
            <span>All Releases</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[#86868b]" />
          </a>
        </div>

        <div id="ios" className="mt-12 rounded-2xl border border-[#e11d48]/30 bg-[#18171b] p-6">
          <h3 className="font-display text-lg font-semibold text-[#f5f5f7]">
            iPhone &amp; iPad
          </h3>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-[#86868b]">
            A native app for iOS and iPadOS 18 or later: timeline TV guide, movies and series, Chromecast,
            AirPlay, Picture in Picture and a built-in demo. STBX is only a player and includes no channels
            or subscriptions.
          </p>
          <a
            href={SITE.appStoreUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#e11d48] px-5 py-2.5 text-sm font-medium text-[#f5f5f7] transition-all duration-200 hover:bg-[#be123c] active:scale-[0.98]"
          >
            <Download className="h-4 w-4" />
            <span>Download on the App Store</span>
          </a>
          <p className="mt-4 flex flex-wrap gap-4 text-xs">
            <a className="underline underline-offset-4" href="/support.html">Support</a>
            <a className="underline underline-offset-4" href="/privacy.html">Privacy</a>
            <a className="underline underline-offset-4" href="/terms.html">Terms</a>
          </p>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-5 lg:grid-cols-3">
          {PLATFORM_DOWNLOADS.map((platform) => (
            <div
              key={platform.id}
              className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#18171b] p-6 transition-all duration-200 hover:border-white/[0.14] hover:bg-[#201f24]"
            >
              <div>
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-[#f5f5f7]">
                    <PlatformIcon id={platform.id} />
                  </div>
                  <div>
                    <h3 className="font-display text-lg font-semibold tracking-[-0.02em] text-[#f5f5f7]">
                      {platform.name}
                    </h3>
                    <p className="text-xs text-[#86868b]">{platform.subtitle}</p>
                  </div>
                </div>

                <p className="mt-5 text-sm leading-relaxed text-[#86868b]">{platform.notes}</p>

                <dl className="mt-5 space-y-2 rounded-xl border border-white/[0.08] bg-[#141316]/80 p-3.5 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-white/40">Package</dt>
                    <dd className="font-mono text-[#f5f5f7]">{platform.formats}</dd>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <dt className="text-white/40">System</dt>
                    <dd className="text-right text-[#86868b]">{platform.requirements}</dd>
                  </div>
                </dl>
              </div>

              <a
                href={SITE.githubReleasesUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#e11d48] px-5 py-2.5 text-sm font-medium text-[#f5f5f7] transition-all duration-200 hover:bg-[#be123c] active:scale-[0.98]"
              >
                <Download className="h-4 w-4" />
                <span>{platform.ctaLabel}</span>
              </a>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
