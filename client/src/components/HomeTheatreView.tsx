import React, { useRef } from 'react';
import { motion } from 'framer-motion';
import {
  Play,
  Plus,
  Bookmark,
  Check,
  ChevronRight,
  ChevronLeft,
  Tv,
  Film,
  Sparkles,
  Flame,
  Radio
} from 'lucide-react';
import { StalkerChannel, MediaType } from '../types';

interface HomeTheatreViewProps {
  channels: StalkerChannel[];
  movies: StalkerChannel[];
  recentChannels?: StalkerChannel[];
  currentChannel: StalkerChannel | null;
  favoriteIds: Set<string>;
  onSelectChannel: (channel: StalkerChannel) => void;
  onToggleFavorite: (channelId: string) => void;
  mediaType: MediaType;
}

export const HomeTheatreView: React.FC<HomeTheatreViewProps> = ({
  channels,
  movies,
  recentChannels = [],
  currentChannel,
  favoriteIds,
  onSelectChannel,
  onToggleFavorite,
  mediaType
}) => {
  const sportsRef = useRef<HTMLDivElement>(null);
  const uhdRef = useRef<HTMLDivElement>(null);
  const moviesRef = useRef<HTMLDivElement>(null);

  // Pick a meaningful featured item: active channel -> most recent -> favorite -> first channel with artwork
  const favoriteChannel = channels.find(c => favoriteIds.has(c.id));
  const heroChannel =
    currentChannel ||
    recentChannels[0] ||
    favoriteChannel ||
    channels.find(c => Boolean(c.logo)) ||
    channels[0];

  const heroBadge = currentChannel
    ? 'Now Playing'
    : recentChannels[0]
      ? 'Continue Watching'
      : favoriteChannel
        ? 'From Your Watchlist'
        : mediaType === 'vod'
          ? 'Featured Title'
          : 'Featured Channel';

  const sportsChannels = channels.filter(
    c =>
      c.name.toLowerCase().includes('sport') ||
      c.name.toLowerCase().includes('tsn') ||
      c.name.toLowerCase().includes('espn') ||
      c.name.toLowerCase().includes('nba') ||
      c.name.toLowerCase().includes('nhl') ||
      c.tv_genre_id === '84' ||
      c.tv_genre_id === '90' ||
      c.tv_genre_id === '266'
  );

  const uhdChannels = channels.filter(
    c => c.name.toUpperCase().includes('4K') || c.name.toUpperCase().includes('UHD')
  );

  const scrollLane = (ref: React.RefObject<HTMLDivElement>, direction: 'left' | 'right') => {
    if (!ref.current) return;
    const offset = direction === 'left' ? -460 : 460;
    ref.current.scrollBy({ left: offset, behavior: 'smooth' });
  };

  return (
    <div className="w-full flex-1 overflow-y-auto pb-28">
      {/* 1. FEATURED / CONTINUE WATCHING STAGE */}
      {heroChannel && (
        <section className="max-w-7xl mx-auto px-6 sm:px-12 pt-6">
          <div className="relative rounded-3xl overflow-hidden bg-gradient-to-br from-[#18171c] via-[#131216] to-[#0e0d10] border border-white/[0.08] shadow-2xl p-6 sm:p-8">
            <div className="absolute -top-24 -right-24 w-80 h-80 bg-[var(--theme-accent)]/15 rounded-full blur-[110px] pointer-events-none" />

            <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-3 flex-wrap">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[var(--theme-accent)]/15 border border-[var(--theme-accent)]/35 text-[var(--theme-accent)] text-xs font-semibold">
                    <Radio className="w-3 h-3" />
                    <span>{heroBadge}</span>
                  </span>
                  {heroChannel.number > 0 && (
                    <span className="px-2.5 py-1 rounded-full bg-white/[0.06] text-white/75 text-xs font-mono border border-white/[0.08]">
                      CH {heroChannel.number}
                    </span>
                  )}
                  {heroChannel.genre_title && (
                    <span className="px-2.5 py-1 rounded-full bg-white/[0.06] text-white/75 text-xs font-medium border border-white/[0.08]">
                      {heroChannel.genre_title}
                    </span>
                  )}
                </div>

                <h1 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white tracking-tight truncate">
                  {heroChannel.name}
                </h1>

                {(heroChannel.cur_playing_desc || heroChannel.cur_playing) && (
                  <p className="text-sm text-white/65 mt-2 max-w-2xl line-clamp-2 leading-relaxed">
                    {heroChannel.cur_playing_desc || heroChannel.cur_playing}
                  </p>
                )}

                <div className="flex items-center gap-3 mt-5 flex-wrap">
                  <button
                    onClick={() => onSelectChannel(heroChannel)}
                    className="flex items-center gap-2 px-6 py-2.5 bg-white hover:bg-white/90 text-black text-sm font-semibold rounded-full shadow-lg active:scale-[0.98] transition-all duration-150"
                  >
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                    <span>{mediaType === 'vod' ? 'Play Title' : 'Watch Live'}</span>
                  </button>

                  <button
                    onClick={() => onToggleFavorite(heroChannel.id)}
                    className={`flex items-center gap-2 px-5 py-2.5 rounded-full text-sm font-semibold backdrop-blur-xl border transition-all duration-150 active:scale-[0.98] ${
                      favoriteIds.has(heroChannel.id)
                        ? 'bg-[var(--theme-accent)]/20 border-[var(--theme-accent)] text-[var(--theme-accent)]'
                        : 'bg-white/[0.07] hover:bg-white/[0.13] border-white/[0.12] text-white'
                    }`}
                  >
                    {favoriteIds.has(heroChannel.id) ? (
                      <>
                        <Check className="w-4 h-4 text-[var(--theme-accent)]" />
                        <span>In Watchlist</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4" />
                        <span>Watchlist</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              {/* Clean Framed Preview Artwork */}
              <div className="shrink-0 w-full md:w-64 aspect-video rounded-2xl bg-[#0b0a0d] border border-white/[0.08] flex items-center justify-center overflow-hidden p-4 shadow-inner">
                {heroChannel.logo ? (
                  <img
                    src={heroChannel.logo}
                    alt={heroChannel.name}
                    decoding="async"
                    className="max-w-full max-h-full object-contain"
                  />
                ) : (
                  <Tv className="w-10 h-10 text-white/25" />
                )}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 2. HORIZONTAL SWIMLANES */}
      <div className="space-y-10 px-6 sm:px-12 mt-6 max-w-7xl mx-auto">
        {/* SWIMLANE A: PREMIER SPORTS NETWORKS */}
        {sportsChannels.length > 0 && (
          <div className="relative group">
            <div className="flex items-center justify-between mb-3.5">
              <div className="flex items-center gap-2">
                <Flame className="w-4 h-4 text-[var(--theme-accent)]" />
                <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                  Premier Sports Networks
                </h2>
                <span className="text-xs text-white/60 bg-white/[0.06] px-2.5 py-0.5 rounded-full border border-white/[0.08]">
                  {sportsChannels.length} Live
                </span>
              </div>

              <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={() => scrollLane(sportsRef, 'left')}
                  aria-label="Scroll sports swimlane left"
                  className="p-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-white/70 hover:text-white transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => scrollLane(sportsRef, 'right')}
                  aria-label="Scroll sports swimlane right"
                  className="p-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-white/70 hover:text-white transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div
              ref={sportsRef}
              className="flex items-center gap-4 overflow-x-auto no-scrollbar scroll-smooth pb-3"
            >
              {sportsChannels.slice(0, 24).map(c => {
                const isSelected = currentChannel?.id === c.id;
                return (
                  <div
                    key={c.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`Play ${c.name}`}
                    onClick={() => onSelectChannel(c)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectChannel(c);
                      }
                    }}
                    className={`relative flex-shrink-0 w-64 rounded-2xl p-3.5 cursor-pointer border transition-all duration-200 group/card ${
                      isSelected
                        ? 'bg-white/[0.12] border-[var(--theme-accent)] shadow-xl shadow-[var(--theme-accent)]/25 ring-2 ring-[var(--theme-accent)]'
                        : 'bg-[#18171b]/80 hover:bg-[#201f24] border-white/[0.08] hover:border-white/[0.16] hover:scale-[1.02] shadow-md hover:shadow-2xl'
                    }`}
                  >
                    <div className="relative aspect-video rounded-xl bg-[#121114] border border-white/[0.06] overflow-hidden mb-3 flex items-center justify-center">
                      {c.logo ? (
                        <img
                          src={c.logo}
                          alt={c.name}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover group-hover/card:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <Tv className="w-6 h-6 text-white/30" />
                      )}

                      <div className="absolute top-2 left-2 px-2 py-0.5 rounded-lg bg-black/60 backdrop-blur-md text-white/90 text-[10px] font-semibold border border-white/[0.10]">
                        CH {c.number}
                      </div>

                      <div className="absolute inset-0 bg-black/30 opacity-0 group-hover/card:opacity-100 flex items-center justify-center transition-opacity">
                        <div className="w-10 h-10 rounded-full bg-white text-black flex items-center justify-center shadow-lg">
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        </div>
                      </div>
                    </div>

                    <h4 className="font-semibold text-xs text-white truncate">{c.name}</h4>
                    <p className="text-[11px] text-white/60 truncate mt-0.5">
                      {c.cur_playing || 'Live Sports Broadcast'}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* SWIMLANE B: 4K ULTRA HD BROADCASTS */}
        {uhdChannels.length > 0 && (
          <div className="relative group">
            <div className="flex items-center justify-between mb-3.5">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-amber-300" />
                <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                  High Definition Broadcasts
                </h2>
                <span className="text-xs text-white/60 bg-white/[0.06] px-2.5 py-0.5 rounded-full border border-white/[0.08]">
                  {uhdChannels.length} Streams
                </span>
              </div>

              <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={() => scrollLane(uhdRef, 'left')}
                  aria-label="Scroll HD swimlane left"
                  className="p-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-white/70 hover:text-white transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => scrollLane(uhdRef, 'right')}
                  aria-label="Scroll HD swimlane right"
                  className="p-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-white/70 hover:text-white transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div
              ref={uhdRef}
              className="flex items-center gap-4 overflow-x-auto no-scrollbar scroll-smooth pb-3"
            >
              {uhdChannels.map(c => {
                const isSelected = currentChannel?.id === c.id;
                return (
                  <div
                    key={c.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`Play ${c.name}`}
                    onClick={() => onSelectChannel(c)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectChannel(c);
                      }
                    }}
                    className={`relative flex-shrink-0 w-64 rounded-2xl p-3.5 cursor-pointer border transition-all duration-200 group/card ${
                      isSelected
                        ? 'bg-white/[0.12] border-[var(--theme-accent)] shadow-xl shadow-[var(--theme-accent)]/25 ring-2 ring-[var(--theme-accent)]'
                        : 'bg-[#18171b]/80 hover:bg-[#201f24] border-white/[0.08] hover:border-white/[0.16] hover:scale-[1.02] shadow-md hover:shadow-2xl'
                    }`}
                  >
                    <div className="relative aspect-video rounded-xl bg-[#121114] border border-white/[0.06] overflow-hidden mb-3 flex items-center justify-center">
                      {c.logo ? (
                        <img
                          src={c.logo}
                          alt={c.name}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover group-hover/card:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <Tv className="w-6 h-6 text-white/30" />
                      )}

                      <div className="absolute top-2 right-2 px-2 py-0.5 rounded-lg bg-black/70 backdrop-blur-md text-[var(--theme-accent)] text-[10px] font-bold border border-white/[0.12]">
                        HD
                      </div>

                      <div className="absolute inset-0 bg-black/30 opacity-0 group-hover/card:opacity-100 flex items-center justify-center transition-opacity">
                        <div className="w-10 h-10 rounded-full bg-white text-black flex items-center justify-center shadow-lg">
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        </div>
                      </div>
                    </div>

                    <h4 className="font-semibold text-xs text-white truncate">{c.name}</h4>
                    <p className="text-[11px] text-white/60 truncate mt-0.5">
                      {c.cur_playing || 'Live Satellite Feed'}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* SWIMLANE C: FEATURE FILMS & TRENDING VOD */}
        {movies.length > 0 && (
          <div className="relative group">
            <div className="flex items-center justify-between mb-3.5">
              <div className="flex items-center gap-2">
                <Film className="w-4 h-4 text-[var(--theme-accent)]" />
                <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                  Feature Films & VOD
                </h2>
                <span className="text-xs text-white/60 bg-white/[0.06] px-2.5 py-0.5 rounded-full border border-white/[0.08]">
                  Catalog
                </span>
              </div>

              <div className="flex items-center gap-1.5 opacity-0 group-hover:opacity-100 transition-opacity">
                <button
                  onClick={() => scrollLane(moviesRef, 'left')}
                  aria-label="Scroll movies swimlane left"
                  className="p-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-white/70 hover:text-white transition-colors"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  onClick={() => scrollLane(moviesRef, 'right')}
                  aria-label="Scroll movies swimlane right"
                  className="p-1.5 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-white/70 hover:text-white transition-colors"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div
              ref={moviesRef}
              className="flex items-center gap-4 overflow-x-auto no-scrollbar scroll-smooth pb-3"
            >
              {movies.slice(0, 24).map(m => {
                const isSelected = currentChannel?.id === m.id;
                return (
                  <div
                    key={m.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`Play ${m.name}`}
                    onClick={() => onSelectChannel(m)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectChannel(m);
                      }
                    }}
                    className={`relative flex-shrink-0 w-44 rounded-2xl overflow-hidden cursor-pointer border transition-all duration-200 group/poster ${
                      isSelected
                        ? 'bg-white/[0.12] border-[var(--theme-accent)] shadow-xl shadow-[var(--theme-accent)]/25 ring-2 ring-[var(--theme-accent)]'
                        : 'bg-[#18171b]/80 hover:bg-[#201f24] border-white/[0.08] hover:border-white/[0.16] hover:scale-[1.03] shadow-md hover:shadow-2xl'
                    }`}
                  >
                    <div className="relative aspect-[2/3] w-full bg-[#121114] overflow-hidden flex items-center justify-center">
                      {m.logo ? (
                        <img
                          src={m.logo}
                          alt={m.name}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover group-hover/poster:scale-105 transition-transform duration-300"
                        />
                      ) : (
                        <Film className="w-7 h-7 text-white/30" />
                      )}

                      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/poster:opacity-100 flex items-center justify-center transition-opacity">
                        <div className="w-11 h-11 rounded-full bg-white text-black flex items-center justify-center shadow-xl">
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        </div>
                      </div>
                    </div>

                    <div className="p-3">
                      <h4 className="font-semibold text-xs text-white truncate">{m.name}</h4>
                      <p className="text-[11px] text-white/60 truncate mt-0.5">
                        {m.cur_playing || 'Feature Film'}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
