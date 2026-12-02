import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Play, Star } from 'lucide-react';
import { EpisodeRatingItem, SeriesRatingsMatrix } from '../types';

interface EpisodeRatingHeatmapProps {
  matrix: SeriesRatingsMatrix;
  onSelectEpisode?: (seasonNum: number, episodeNum: number) => void;
}

export const EpisodeRatingHeatmap: React.FC<EpisodeRatingHeatmapProps> = ({ matrix, onSelectEpisode }) => {
  const [activeCell, setActiveCell] = useState<{
    seasonNum: number;
    episodeNum: number;
    rating: number;
    title?: string;
  } | null>(null);

  // Group matrix episodes by season and episode number
  const lookup = React.useMemo(() => {
    const map = new Map<string, EpisodeRatingItem>();
    matrix.episodes.forEach((ep) => {
      map.set(`${ep.seasonNumber}-${ep.episodeNumber}`, ep);
    });
    return map;
  }, [matrix]);

  // Determine season count and episode count
  const seasons = Array.from({ length: Math.max(1, matrix.seasonsCount) }, (_, i) => i + 1);
  const maxEpisodes = Math.max(1, matrix.maxEpisodes);
  const episodes = Array.from({ length: maxEpisodes }, (_, i) => i + 1);

  // Exact color mapping matching IMDb Series Heatmaps (Screenshot 2: Breaking Bad / Game of Thrones chart)
  const getRatingStyle = (rating: number) => {
    if (rating >= 9.6) {
      return {
        bg: 'bg-[#14532d]', // Deep emerald green (e.g. 9.7, 10.0)
        text: 'text-white',
        border: 'border-emerald-600/40',
      };
    } else if (rating >= 9.0) {
      return {
        bg: 'bg-[#166534]', // Forest green (e.g. 9.2, 9.3)
        text: 'text-white',
        border: 'border-emerald-500/40',
      };
    } else if (rating >= 8.5) {
      return {
        bg: 'bg-[#22c55e]', // Vibrant emerald green (e.g. 8.6, 8.8)
        text: 'text-[#052e16] font-semibold',
        border: 'border-green-400/50',
      };
    } else if (rating >= 8.0) {
      return {
        bg: 'bg-[#4ade80]', // Bright light green (e.g. 8.2, 8.3)
        text: 'text-[#052e16] font-semibold',
        border: 'border-green-300/50',
      };
    } else if (rating >= 7.5) {
      return {
        bg: 'bg-[#facc15]', // Distinctive warm amber/gold (e.g. 7.9 in screenshot)
        text: 'text-[#422006] font-bold',
        border: 'border-amber-300/70',
      };
    } else if (rating >= 7.0) {
      return {
        bg: 'bg-[#fb923c]', // Warm orange
        text: 'text-white font-semibold',
        border: 'border-orange-500/50',
      };
    } else {
      return {
        bg: 'bg-[#ef4444]', // Red
        text: 'text-white font-semibold',
        border: 'border-red-600/50',
      };
    }
  };

  return (
    <div className="flex flex-col select-none py-1">
      {/* Legend & Stats Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2 px-1">
        <div className="flex items-center gap-2.5">
          <div className="w-5 h-5 rounded-full bg-[#f5c518] flex items-center justify-center shrink-0 shadow-sm">
            <span className="text-[7.5px] font-black text-black tracking-tighter leading-none select-none font-mono">
              IMDb
            </span>
          </div>
          <span className="text-sm font-semibold text-white tracking-tight">
            Episode Ratings Trajectory
          </span>
          <span className="text-xs text-[#86868b] font-medium hidden md:inline">
            • Hover over any cell to preview, click to play
          </span>
        </div>

        {/* Color Key */}
        <div className="flex items-center gap-3 text-xs text-[#86868b]">
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-md bg-[#166534] border border-emerald-500/40" />
            <span className="tabular-nums">9.0+</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-md bg-[#22c55e] border border-green-400/50" />
            <span className="tabular-nums">8.0 – 8.9</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-md bg-[#facc15] border border-amber-300/70" />
            <span className="tabular-nums">7.5 – 7.9</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-md bg-[#ef4444] border border-red-600/50" />
            <span className="tabular-nums">&lt; 7.5</span>
          </div>
        </div>
      </div>

      {/* Main Heatmap Grid (with generous top padding for above-cell popover) */}
      <div className="overflow-x-auto pb-6 pt-16">
        <div className="inline-block min-w-full">
          {/* Season Column Headers */}
          <div className="flex items-center gap-2.5 mb-2.5 pl-10">
            {seasons.map((s) => (
              <div
                key={`season-hdr-${s}`}
                className="w-14 sm:w-16 text-center text-xs sm:text-sm font-bold text-white/80 tracking-tight"
              >
                S{s}
              </div>
            ))}
          </div>

          {/* Episode Rows */}
          <div className="flex flex-col gap-2.5">
            {episodes.map((epNum) => {
              // Ensure this row has at least one episode
              const hasAny = seasons.some((s) => lookup.has(`${s}-${epNum}`));
              if (!hasAny) return null;

              return (
                <div key={`ep-row-${epNum}`} className="flex items-center gap-2.5">
                  {/* Row Label (E1, E2, ...) */}
                  <div className="w-8 text-right text-xs sm:text-sm font-semibold text-white/50 tabular-nums">
                    E{epNum}
                  </div>

                  {/* Season Rating Cells */}
                  {seasons.map((s) => {
                    const item = lookup.get(`${s}-${epNum}`);
                    if (!item) {
                      return (
                        <div
                          key={`empty-${s}-${epNum}`}
                          className="w-14 sm:w-16 h-11 sm:h-12 rounded-xl bg-transparent"
                        />
                      );
                    }

                    const style = getRatingStyle(item.rating);
                    const isSelected =
                      activeCell?.seasonNum === s && activeCell?.episodeNum === epNum;

                    return (
                      <div
                        key={`cell-wrap-${s}-${epNum}`}
                        className={`relative ${isSelected ? 'z-40' : 'z-0'}`}
                        onMouseEnter={() =>
                          setActiveCell({
                            seasonNum: s,
                            episodeNum: epNum,
                            rating: item.rating,
                            title: item.title,
                          })
                        }
                        onMouseLeave={() => setActiveCell(null)}
                      >
                        <motion.button
                          whileHover={{ scale: 1.06, y: -1 }}
                          whileTap={{ scale: 0.95 }}
                          onFocus={() =>
                            setActiveCell({
                              seasonNum: s,
                              episodeNum: epNum,
                              rating: item.rating,
                              title: item.title,
                            })
                          }
                          onBlur={() => setActiveCell(null)}
                          onClick={() => onSelectEpisode?.(s, epNum)}
                          aria-label={`Season ${s}, Episode ${epNum}: rated ${item.rating.toFixed(1)} out of 10${item.title ? ` - ${item.title}` : ''}`}
                          className={`w-14 sm:w-16 h-11 sm:h-12 rounded-xl flex items-center justify-center text-xs sm:text-sm font-bold tabular-nums transition-all relative cursor-pointer border ${style.bg} ${style.text} ${style.border} ${
                            isSelected
                              ? 'ring-2 ring-white shadow-[0_0_20px_rgba(255,255,255,0.5)]'
                              : 'shadow-sm hover:shadow-md'
                          }`}
                        >
                          {item.rating.toFixed(1)}
                        </motion.button>

                        {/* Interactive Floating Details Popover Directly Above the Episode Cell */}
                        <AnimatePresence>
                          {isSelected && (
                            <motion.div
                              initial={{ opacity: 0, y: 6, scale: 0.95 }}
                              animate={{ opacity: 1, y: 0, scale: 1 }}
                              exit={{ opacity: 0, y: 4, scale: 0.96 }}
                              transition={{ duration: 0.14, ease: 'easeOut' }}
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectEpisode?.(s, epNum);
                              }}
                              className={`absolute bottom-full mb-3 z-50 pointer-events-auto cursor-pointer w-60 sm:w-64 p-3.5 rounded-2xl bg-[#18171b]/95 backdrop-blur-2xl border border-white/[0.18] shadow-[0_20px_50px_rgba(0,0,0,0.95)] flex flex-col gap-2 ${
                                s === 1
                                  ? 'left-0'
                                  : s === seasons.length
                                  ? 'right-0'
                                  : 'left-1/2 -translate-x-1/2'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <div className="flex items-center gap-1.5">
                                  <div
                                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold tabular-nums border shadow-sm ${style.bg} ${style.text} ${style.border}`}
                                  >
                                    {item.rating.toFixed(1)}
                                  </div>
                                  <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-[var(--theme-accent)]">
                                    S{s} • E{epNum}
                                  </span>
                                </div>

                                <div className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-white hover:bg-white/90 text-black font-semibold text-[10px] shadow-sm transition-transform active:scale-95">
                                  <Play className="w-2.5 h-2.5 fill-black" />
                                  <span>Play</span>
                                </div>
                              </div>

                              <div>
                                <h4 className="text-xs sm:text-sm font-bold text-white tracking-tight line-clamp-2 leading-snug">
                                  {item.title || `Episode ${epNum}`}
                                </h4>
                                <span className="text-[10px] text-[#86868b] mt-0.5 block">
                                  Click cell or popup to play
                                </span>
                              </div>

                              {/* Downward Pointer Arrow */}
                              <div
                                className={`w-2.5 h-2.5 rotate-45 bg-[#18171b] border-r border-b border-white/[0.18] absolute -bottom-1.5 ${
                                  s === 1
                                    ? 'left-6'
                                    : s === seasons.length
                                    ? 'right-6'
                                    : 'left-1/2 -translate-x-1/2'
                                }`}
                              />
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
