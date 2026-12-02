import React, { useState, useEffect, useRef } from 'react';
import { StalkerSeries, StalkerSeason, StalkerEpisode } from '../types';
import { Play, Layers, Film, X, ChevronLeft, ChevronRight, Clock, Star } from 'lucide-react';

interface SeriesEpisodeShelfProps {
  series: StalkerSeries;
  seasons: StalkerSeason[];
  currentEpisode: StalkerEpisode | null;
  onSelectEpisode: (episode: StalkerEpisode, seriesTitle: string) => void;
  onCloseShelf?: () => void;
}

export const SeriesEpisodeShelf: React.FC<SeriesEpisodeShelfProps> = ({
  series,
  seasons,
  currentEpisode,
  onSelectEpisode,
  onCloseShelf
}) => {
  const initialSeason = currentEpisode?.seasonNumber || (seasons[0]?.seasonNumber ?? 1);
  const [selectedSeasonNum, setSelectedSeasonNum] = useState<number>(initialSeason);
  const scrollContainerRef = useRef<HTMLDivElement>(null);

  // Sync selected season tab when current playing episode changes
  useEffect(() => {
    if (currentEpisode?.seasonNumber) {
      setSelectedSeasonNum(currentEpisode.seasonNumber);
    }
  }, [currentEpisode?.seasonNumber]);

  const activeSeason = seasons.find(s => s.seasonNumber === selectedSeasonNum) || seasons[0];
  const episodes = activeSeason?.episodes || [];

  const handleScroll = (direction: 'left' | 'right') => {
    if (!scrollContainerRef.current) return;
    const amount = direction === 'left' ? -380 : 380;
    scrollContainerRef.current.scrollBy({ left: amount, behavior: 'smooth' });
  };

  const formatDuration = (seconds?: number) => {
    if (!seconds) return '';
    const mins = Math.floor(seconds / 60);
    return `${mins}m`;
  };

  return (
    <div className="w-full px-4 md:px-6 py-4 border-b border-white/[0.08] bg-[#121115]/90 backdrop-blur-2xl transition-all animate-in fade-in duration-200">
      {/* Top Shelf Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-13 rounded-lg overflow-hidden bg-white/[0.06] border border-white/[0.10] shrink-0">
            {series.cover ? (
              <img
                src={series.cover}
                alt={series.name}
                className="w-full h-full object-cover"
                loading="lazy"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center text-white/40">
                <Layers className="w-4 h-4" />
              </div>
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded-md bg-purple-500/20 border border-purple-500/30 text-purple-300 text-[10px] font-bold uppercase tracking-wider">
                Series Shelf
              </span>
              {series.year && (
                <span className="text-[11px] text-white/50 font-mono">{series.year}</span>
              )}
              {series.rating && (
                <div className="flex items-center gap-1 text-[11px] text-amber-300 font-medium">
                  <Star className="w-3 h-3 fill-amber-300" />
                  <span>{series.rating}</span>
                </div>
              )}
            </div>
            <h3 className="text-base font-bold text-white tracking-tight truncate mt-0.5" title={series.name}>
              {series.name}
            </h3>
          </div>
        </div>

        {/* Season Selector Tabs & Shelf Controls */}
        <div className="flex items-center gap-2">
          {seasons.length > 1 && (
            <div className="flex items-center bg-white/[0.06] p-0.5 rounded-xl border border-white/[0.08] overflow-x-auto no-scrollbar">
              {seasons.map(s => {
                const isActive = s.seasonNumber === selectedSeasonNum;
                return (
                  <button
                    key={s.seasonNumber}
                    onClick={() => setSelectedSeasonNum(s.seasonNumber)}
                    className={`px-3 py-1 text-xs font-semibold rounded-lg transition-all shrink-0 cursor-pointer ${
                      isActive
                        ? 'bg-white text-black shadow-sm'
                        : 'text-white/60 hover:text-white'
                    }`}
                  >
                    Season {s.seasonNumber}
                  </button>
                );
              })}
            </div>
          )}

          {/* Carousel Arrows */}
          <div className="hidden md:flex items-center gap-1">
            <button
              onClick={() => handleScroll('left')}
              aria-label="Scroll episodes backward"
              className="w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-white/70 hover:text-white flex items-center justify-center transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              onClick={() => handleScroll('right')}
              aria-label="Scroll episodes forward"
              className="w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-white/70 hover:text-white flex items-center justify-center transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          {onCloseShelf && (
            <button
              onClick={onCloseShelf}
              aria-label="Close series shelf and browse full catalog"
              title="Browse Full Catalog"
              className="px-2.5 py-1 text-xs font-medium rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-white/70 hover:text-white flex items-center gap-1.5 transition-colors border border-white/[0.08]"
            >
              <Film className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Browse Catalog</span>
            </button>
          )}
        </div>
      </div>

      {/* Episodes Carousel Row */}
      {episodes.length === 0 ? (
        <div className="py-8 text-center text-white/40 text-xs">
          No episodes available in Season {selectedSeasonNum}.
        </div>
      ) : (
        <div
          ref={scrollContainerRef}
          className="flex items-center gap-3 overflow-x-auto no-scrollbar pb-1 pt-0.5 scroll-smooth"
        >
          {episodes.map(ep => {
            const isPlaying =
              currentEpisode?.id === ep.id ||
              (currentEpisode?.seriesId === ep.seriesId &&
                currentEpisode?.seasonNumber === ep.seasonNumber &&
                currentEpisode?.episodeNumber === ep.episodeNumber);

            return (
              <div
                key={ep.id}
                onClick={() => onSelectEpisode(ep, series.name)}
                role="button"
                tabIndex={0}
                onKeyDown={e => e.key === 'Enter' && onSelectEpisode(ep, series.name)}
                className={`group relative w-56 sm:w-64 rounded-2xl p-2.5 cursor-pointer border transition-all duration-150 shrink-0 select-none ${
                  isPlaying
                    ? 'bg-purple-950/40 border-purple-400/80 shadow-lg shadow-purple-500/20 ring-1 ring-purple-400'
                    : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/[0.08] hover:border-white/[0.16]'
                }`}
              >
                {/* Thumbnail Preview */}
                <div className="relative aspect-video w-full rounded-xl bg-black/40 overflow-hidden mb-2 border border-white/[0.06]">
                  {ep.screenshot ? (
                    <img
                      src={ep.screenshot}
                      alt={ep.name}
                      loading="lazy"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-white/30 font-mono font-bold text-sm">
                      EP {String(ep.episodeNumber).padStart(2, '0')}
                    </div>
                  )}

                  <div className="absolute top-2 left-2 px-1.5 py-0.5 rounded-md bg-black/60 backdrop-blur-md text-[10px] font-mono font-bold text-purple-300 border border-purple-500/30">
                    EP {ep.episodeNumber}
                  </div>

                  {ep.duration && (
                    <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded-md bg-black/70 backdrop-blur-md text-[9px] font-mono text-white/70">
                      {formatDuration(ep.duration)}
                    </div>
                  )}

                  {/* Play Overlay */}
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                    <div className="w-8 h-8 rounded-full bg-white text-black flex items-center justify-center shadow-lg transform group-hover:scale-110 transition-transform">
                      <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                    </div>
                  </div>
                </div>

                {/* Episode Meta */}
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h4 className="font-semibold text-xs text-white truncate group-hover:text-purple-300 transition-colors">
                      {ep.name}
                    </h4>
                    {isPlaying && (
                      <span className="shrink-0 px-1.5 py-0.5 rounded-md bg-purple-500/30 text-purple-200 text-[9px] font-bold tracking-wider uppercase">
                        Playing
                      </span>
                    )}
                  </div>
                  {ep.description && (
                    <p className="text-[11px] text-white/50 line-clamp-1 mt-0.5">
                      {ep.description}
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
