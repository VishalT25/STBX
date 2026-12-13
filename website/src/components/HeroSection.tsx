import { useEffect, useState } from 'react';
import {
  Airplay,
  Coffee,
  Download,
  Film,
  Maximize2,
  Pause,
  Play,
  Search,
  Star,
  Tv,
  Volume2,
} from 'lucide-react';
import { PLATFORM_DOWNLOADS, SITE } from '../config/site';

type PreviewTab = 'live' | 'movies';

const LIVE_CHANNELS = [
  { num: '014', name: 'Arena Sports', category: 'Sports', res: '2160p' },
  { num: '028', name: 'Matchday 1', category: 'Sports', res: '1080p60' },
  { num: '102', name: 'City News', category: 'News', res: '1080p' },
];

const VOD_TITLES = [
  { num: '4K', name: 'Big Buck Bunny', category: 'Animation · 2008', res: 'HDR' },
  { num: '4K', name: 'Tears of Steel', category: 'Sci-Fi · 2012', res: '2160p' },
  { num: 'HD', name: 'Sintel', category: 'Fantasy · 2010', res: '1080p' },
];

export function HeroSection() {
  const [activeTab, setActiveTab] = useState<PreviewTab>('live');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(true);
  const [stars, setStars] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch('https://api.github.com/repos/VishalT25/STBX')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && typeof data.stargazers_count === 'number') {
          setStars(data.stargazers_count);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const items = activeTab === 'live' ? LIVE_CHANNELS : VOD_TITLES;
  const activeItem = items[selectedIndex] ?? items[0];

  return (
    <section className="relative overflow-hidden pb-20 pt-16 sm:pb-28 sm:pt-24">
      <div
        className="pointer-events-none absolute left-1/2 top-20 -z-10 h-[380px] w-[720px] -translate-x-1/2 rounded-full bg-[#e11d48]/12 blur-[140px]"
        aria-hidden="true"
      />

      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="font-display text-4xl font-bold leading-[1.08] tracking-[-0.025em] text-[#f5f5f7] sm:text-6xl">
            IPTV without the clutter.
          </h1>

          <p className="mx-auto mt-5 max-w-xl text-base leading-relaxed text-[#86868b] sm:text-lg">
            A free, native Stalker and Ministra media player for iPhone, iPad, macOS, Windows, and Linux.
          </p>

          <p className="mt-4 text-sm font-medium text-[#fb7185]">
            <a href={SITE.appStoreUrl} target="_blank" rel="noopener noreferrer">
              iPhone and iPad: now on the App Store
            </a>
          </p>

          {/* Equal Platform Download Row */}
          <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
            {PLATFORM_DOWNLOADS.map((platform) => (
              <a
                key={platform.id}
                href={SITE.githubReleasesUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 rounded-full border border-white/[0.14] bg-white/[0.06] px-5 py-2.5 text-sm font-medium text-[#f5f5f7] backdrop-blur-xl transition-all duration-200 hover:border-[#e11d48]/50 hover:bg-[#e11d48] active:scale-[0.98]"
              >
                <Download className="h-4 w-4" />
                <span>{platform.name}</span>
              </a>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-center gap-4 text-xs text-[#86868b]">
            <span className="font-mono text-white/50">v{SITE.version}</span>
            <span className="text-white/20">·</span>
            <a
              href={SITE.githubRepoUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[#f5f5f7]/80 transition-colors hover:text-[#f5f5f7]"
            >
              <Star className="h-3.5 w-3.5 text-[#fb7185]" />
              <span>GitHub</span>
              <span className="rounded-md border border-white/[0.08] bg-white/[0.05] px-1.5 py-0.5 font-mono text-[11px] tabular-nums text-white/70">
                {(stars ?? 0).toLocaleString()}
              </span>
            </a>
            <span className="text-white/20">·</span>
            <a
              href={SITE.supportUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-[#f5f5f7]/80 transition-colors hover:text-[#f5f5f7]"
            >
              <Coffee className="h-3.5 w-3.5 text-[#fb7185]" />
              <span>Buy Me a Coffee</span>
            </a>
          </div>
        </div>

        {/* App Preview */}
        <div className="relative mx-auto mt-14 max-w-5xl">
          <div className="overflow-hidden rounded-[24px] border border-white/[0.10] bg-[#141316]/90 shadow-2xl backdrop-blur-2xl">
            <div className="flex items-center justify-between border-b border-white/[0.08] bg-[#141316]/80 px-4 py-3 sm:px-5">
              <div className="flex items-center gap-2">
                <span className="h-3 w-3 rounded-full bg-[#ff5f57]/90" />
                <span className="h-3 w-3 rounded-full bg-[#febc2e]/90" />
                <span className="h-3 w-3 rounded-full bg-[#28c840]/90" />
              </div>

              <div className="hidden items-center gap-2 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs text-[#86868b] sm:flex sm:w-72">
                <Search className="h-3.5 w-3.5 text-white/40" />
                <span className="flex-1 text-left">Search channels, movies, series…</span>
                <kbd className="rounded bg-white/[0.08] px-1.5 py-0.5 font-mono text-[10px] text-white/60">
                  /
                </kbd>
              </div>

              <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-0.5 font-mono text-[11px] text-white/50">
                00:1A:79:4B:82:10
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-[230px_1fr]">
              <aside className="border-b border-white/[0.08] bg-[#141316]/60 p-4 md:border-b-0 md:border-r">
                <div className="grid grid-cols-2 rounded-full border border-white/[0.08] bg-white/[0.04] p-1">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('live');
                      setSelectedIndex(0);
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-medium transition-all duration-200 ${
                      activeTab === 'live'
                        ? 'bg-[#e11d48] text-[#f5f5f7]'
                        : 'text-[#86868b] hover:text-[#f5f5f7]'
                    }`}
                  >
                    <Tv className="h-3.5 w-3.5" />
                    <span>Live TV</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab('movies');
                      setSelectedIndex(0);
                    }}
                    className={`flex items-center justify-center gap-1.5 rounded-full py-1.5 text-xs font-medium transition-all duration-200 ${
                      activeTab === 'movies'
                        ? 'bg-[#e11d48] text-[#f5f5f7]'
                        : 'text-[#86868b] hover:text-[#f5f5f7]'
                    }`}
                  >
                    <Film className="h-3.5 w-3.5" />
                    <span>Movies</span>
                  </button>
                </div>

                <div className="mt-4 space-y-1">
                  {items.map((item, idx) => {
                    const isSelected = idx === selectedIndex;
                    return (
                      <button
                        key={item.name}
                        type="button"
                        onClick={() => setSelectedIndex(idx)}
                        className={`flex w-full items-center justify-between rounded-xl px-2.5 py-2 text-left transition-colors ${
                          isSelected
                            ? 'bg-white/[0.10] text-[#f5f5f7]'
                            : 'text-[#86868b] hover:bg-white/[0.05] hover:text-[#f5f5f7]'
                        }`}
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="w-7 shrink-0 text-xs font-medium tabular-nums text-white/40">
                            {item.num}
                          </span>
                          <span className="truncate text-xs font-medium">{item.name}</span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </aside>

              <div className="relative flex min-h-[280px] flex-col justify-between overflow-hidden bg-[#0d0c0e] p-6 sm:min-h-[320px] sm:p-8">
                <div
                  className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,_rgba(225,29,72,0.16),_transparent_60%)]"
                  aria-hidden="true"
                />

                <div className="relative z-10 flex items-center justify-between">
                  <span className="rounded-full border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-xs text-[#86868b]">
                    {activeTab === 'live' ? 'Live' : 'VOD'} · {activeItem.res}
                  </span>
                </div>

                <div className="relative z-10 my-6">
                  <p className="text-xs font-medium text-[#86868b]">{activeItem.category}</p>
                  <h2 className="mt-1 font-display text-2xl font-bold tracking-[-0.02em] text-[#f5f5f7] sm:text-3xl">
                    {activeItem.name}
                  </h2>
                </div>

                <div className="relative z-10 mx-auto flex w-full max-w-md items-center justify-between rounded-2xl border border-white/[0.12] bg-black/70 px-4 py-2.5 backdrop-blur-3xl">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setIsPlaying((p) => !p)}
                      className="flex h-8 w-8 items-center justify-center rounded-full bg-[#e11d48] text-[#f5f5f7] transition-transform hover:bg-[#be123c] active:scale-[0.95]"
                      aria-label={isPlaying ? 'Pause preview' : 'Play preview'}
                    >
                      {isPlaying ? (
                        <Pause className="h-3.5 w-3.5" />
                      ) : (
                        <Play className="h-3.5 w-3.5 translate-x-[1px]" />
                      )}
                    </button>
                    <div className="text-left">
                      <div className="text-xs font-medium text-[#f5f5f7]">
                        {isPlaying ? 'Playing' : 'Paused'}
                      </div>
                      <div className="text-[11px] tabular-nums text-[#86868b]">
                        CH {activeItem.num}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 text-[#86868b]">
                    <Volume2 className="h-4 w-4" />
                    <Airplay className="h-4 w-4" />
                    <Maximize2 className="h-4 w-4" />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
