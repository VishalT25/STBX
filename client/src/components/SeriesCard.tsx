import React, { useState } from 'react';
import { StalkerSeries } from '../types';
import { Clapperboard, Star, Layers, Play } from 'lucide-react';

interface SeriesCardProps {
  series: StalkerSeries;
  onSelect: (series: StalkerSeries) => void;
}

export const SeriesCard: React.FC<SeriesCardProps> = ({ series, onSelect }) => {
  const [imgError, setImgError] = useState(false);

  return (
    <div
      onClick={() => onSelect(series)}
      role="button"
      tabIndex={0}
      onKeyDown={e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onSelect(series);
        }
      }}
      aria-label={`Open series ${series.name}`}
      className="group relative flex flex-col rounded-2xl cursor-pointer transition-all duration-200 select-none focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none"
    >
      {/* Poster Image Container */}
      <div className="relative aspect-[2/3] w-full rounded-2xl overflow-hidden bg-[#18171b] border border-white/[0.08] group-hover:border-white/[0.22] shadow-lg group-hover:shadow-[0_16px_32px_rgba(0,0,0,0.8)] transition-all duration-300 group-hover:scale-[1.02]">
        {series.cover && !imgError ? (
          <img
            src={series.cover}
            alt={series.name}
            onError={() => setImgError(true)}
            className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
            loading="lazy"
          />
        ) : (
          <div className="w-full h-full flex flex-col items-center justify-center p-4 text-center text-white/30 bg-gradient-to-br from-white/[0.04] to-transparent">
            <Clapperboard className="w-8 h-8 mb-2" />
            <span className="text-[10px] font-mono uppercase tracking-wider">Series</span>
          </div>
        )}

        {/* Ambient Overlay Vignette */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/20 opacity-60 group-hover:opacity-40 transition-opacity" />

        {/* Top Badges */}
        <div className="absolute top-2.5 inset-x-2.5 flex items-center justify-between pointer-events-none">
          <span className="px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-[var(--theme-accent)] text-[10px] font-semibold tracking-wider uppercase">
            Series
          </span>

          {series.rating && (
            <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-black/60 backdrop-blur-md border border-white/10 text-amber-300 text-[10px] font-semibold">
              <Star className="w-2.5 h-2.5 fill-amber-300" />
              <span>{series.rating}</span>
            </div>
          )}
        </div>

        {/* Play Icon Hover Scrim */}
        <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          <div className="w-12 h-12 rounded-full bg-white/90 text-black flex items-center justify-center shadow-2xl transform scale-90 group-hover:scale-100 transition-transform">
            <Play className="w-5 h-5 fill-current ml-0.5" />
          </div>
        </div>

        {/* Bottom Season Count Badge */}
        {series.seasons && series.seasons.length > 0 && (
          <div className="absolute bottom-2.5 left-2.5 flex items-center gap-1 px-2 py-0.5 rounded-md bg-black/70 backdrop-blur-md text-[10px] text-white/80 font-mono">
            <Layers className="w-3 h-3 text-white/60" />
            <span>{series.seasons.length} {series.seasons.length === 1 ? 'Season' : 'Seasons'}</span>
          </div>
        )}
      </div>

      {/* Series Metadata Footer */}
      <div className="mt-2.5 px-0.5">
        <h4 className="text-xs font-semibold text-white/90 group-hover:text-white truncate transition-colors">
          {series.name}
        </h4>
        <div className="flex items-center gap-2 mt-0.5 text-[11px] text-[#86868b] font-medium">
          {series.year && <span>{series.year}</span>}
          {series.year && series.plot && <span>•</span>}
          <span className="truncate">{series.plot || 'TV Series'}</span>
        </div>
      </div>
    </div>
  );
};
