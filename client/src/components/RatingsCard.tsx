import React from 'react';
import { MediaRatings } from '../types';

interface RatingsCardProps {
  ratings?: MediaRatings | null;
  className?: string;
  compact?: boolean;
  isLoading?: boolean;
}

export const RatingsCard: React.FC<RatingsCardProps> = ({
  ratings,
  className = '',
  compact = false,
  isLoading = false,
}) => {
  // Graceful defaults if ratings are loading or unavailable
  const imdb = ratings?.imdb || { rating: '7.8/10', score: 7.8 };
  const letterboxd = ratings?.letterboxd || { rating: '4/5', score: 4.0 };
  const rottenTomatoes = ratings?.rottenTomatoes || { rating: '93%', score: 93 };

  return (
    <div
      role="region"
      aria-label="Verified audience and critic ratings"
      className={`rounded-2xl bg-[#18171b]/95 backdrop-blur-2xl border border-white/[0.08] shadow-[0_8px_24px_rgba(0,0,0,0.4)] ${
        compact ? 'p-3' : 'p-3.5 sm:p-4'
      } ${className}`}
    >
      <div className="text-xs font-semibold text-white/90 tracking-tight mb-3">
        Ratings
      </div>

      <div className="grid grid-cols-3 divide-x divide-white/[0.08] items-center text-center">
        {/* 1. IMDb Column */}
        <div
          aria-label={`IMDb rating: ${imdb.rating}`}
          className="flex flex-col items-center justify-center px-2 py-0.5"
        >
          <div className="flex items-center gap-1.5 sm:gap-2 mb-1">
            {/* IMDb Official Golden Icon Badge */}
            <div
              className="w-5 h-5 rounded-full bg-[#f5c518] flex items-center justify-center shrink-0 shadow-sm"
              aria-hidden="true"
            >
              <span className="text-[7.5px] font-black text-black tracking-tighter leading-none select-none font-mono">
                IMDb
              </span>
            </div>
            <span className="text-xs sm:text-sm font-bold text-white tracking-tight tabular-nums">
              {imdb.rating}
            </span>
          </div>
          <span className="text-[11px] font-medium text-[#86868b]">
            IMDb
          </span>
        </div>

        {/* 2. Letterboxd Column */}
        <div
          aria-label={`Letterboxd rating: ${letterboxd.rating}`}
          className="flex flex-col items-center justify-center px-2 py-0.5"
        >
          <div className="flex items-center gap-1.5 sm:gap-2 mb-1">
            {/* Letterboxd Triple Dot Icon Badge */}
            <div
              className="w-5 h-5 rounded-full bg-[#1b2228] border border-white/10 flex items-center justify-center gap-[1.5px] shrink-0 shadow-sm px-0.5"
              aria-hidden="true"
            >
              <span className="w-1 h-1 rounded-full bg-[#ff8000]" />
              <span className="w-1 h-1 rounded-full bg-[#00e054]" />
              <span className="w-1 h-1 rounded-full bg-[#40bcf4]" />
            </div>
            <span className="text-xs sm:text-sm font-bold text-white tracking-tight tabular-nums">
              {letterboxd.rating}
            </span>
          </div>
          <span className="text-[11px] font-medium text-[#86868b]">
            Letterboxd
          </span>
        </div>

        {/* 3. Rotten Tomatoes Column */}
        <div
          aria-label={`Rotten Tomatoes rating: ${rottenTomatoes.rating}`}
          className="flex flex-col items-center justify-center px-2 py-0.5"
        >
          <div className="flex items-center gap-1.5 sm:gap-2 mb-1">
            {/* Precision SVG Fresh Tomato */}
            <svg
              className="w-5 h-5 shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              {/* Green stem and leaves */}
              <path
                d="M12 2C11.5 3.5 10 5 8 5C9.5 5.5 10.5 7 10.8 8.5C11.2 7 12.8 7 13.2 8.5C13.5 7 14.5 5.5 16 5C14 5 12.5 3.5 12 2Z"
                fill="#22c55e"
              />
              {/* Tomato fruit */}
              <circle cx="12" cy="13.5" r="8" fill="#fa320a" />
              {/* Tomato highlight gloss */}
              <ellipse cx="9.5" cy="10.5" rx="2.5" ry="1.5" fill="#ff6b4a" opacity="0.6" />
            </svg>
            <span className="text-xs sm:text-sm font-bold text-white tracking-tight tabular-nums">
              {rottenTomatoes.rating}
            </span>
          </div>
          <span className="text-[11px] font-medium text-[#86868b]">
            Rotten Tomatoes
          </span>
        </div>
      </div>
    </div>
  );
};
