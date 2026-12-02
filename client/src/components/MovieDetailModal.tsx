import React, { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import { X, Play, Bookmark, Film, Calendar, Star, Sparkles, Clock, Globe } from 'lucide-react';
import { StalkerChannel, MediaRatings } from '../types';
import { StalkerApi } from '../services/api';
import { RatingsCard } from './RatingsCard';
import { parseMediaTitle, MediaEdition } from '../utils/mediaNormalization';

interface MovieDetailModalProps {
  movie: StalkerChannel | null;
  isOpen: boolean;
  onClose: () => void;
  onPlay: (movie: StalkerChannel) => void;
  isFavorite?: boolean;
  onToggleFavorite?: (id: string) => void;
  allCatalogMovies?: StalkerChannel[];
  initialEditions?: MediaEdition[];
}

export const MovieDetailModal: React.FC<MovieDetailModalProps> = ({
  movie,
  isOpen,
  onClose,
  onPlay,
  isFavorite = false,
  onToggleFavorite,
  allCatalogMovies = [],
  initialEditions
}) => {
  const [ratings, setRatings] = useState<MediaRatings | null>(null);
  const [isLoadingRatings, setIsLoadingRatings] = useState<boolean>(false);
  const [imgError, setImgError] = useState<boolean>(false);
  const [selectedEdition, setSelectedEdition] = useState<StalkerChannel | null>(null);

  // Sync selectedEdition when movie changes
  useEffect(() => {
    setSelectedEdition(movie);
  }, [movie]);

  const parsed = useMemo(() => {
    if (!movie) return null;
    return parseMediaTitle(movie.name);
  }, [movie]);

  // Discover all language editions of this movie
  const availableEditions = useMemo(() => {
    // 1. If explicit editions were passed from unified clustering, use them!
    if (initialEditions && initialEditions.length > 0) {
      return initialEditions.map(ed => ({
        channel: ed.channel,
        language: ed.language,
        flag: ed.flag,
        quality: ed.quality
      }));
    }

    if (!movie || !parsed) return [];
    const targetCanonical = parsed.canonicalTitle.toLowerCase().trim();
    if (!targetCanonical) return [];

    const editionsMap = new Map<string, { channel: StalkerChannel; language: string; flag: string; quality?: string }>();

    // Current edition
    editionsMap.set(parsed.language.code, {
      channel: movie,
      language: parsed.language.name,
      flag: parsed.language.flag,
      quality: parsed.quality || (movie.hd ? 'HD' : undefined)
    });

    if (allCatalogMovies && allCatalogMovies.length > 0) {
      const matches = allCatalogMovies.filter(c => {
        const p = parseMediaTitle(c.name);
        return p.canonicalTitle.toLowerCase().trim() === targetCanonical;
      });

      for (const c of matches) {
        const p = parseMediaTitle(c.name);
        const code = p.language.code;
        if (!editionsMap.has(code)) {
          editionsMap.set(code, {
            channel: c,
            language: p.language.name,
            flag: p.language.flag,
            quality: p.quality || (c.hd ? 'HD' : undefined)
          });
        }
      }
    }

    return Array.from(editionsMap.values());
  }, [movie, parsed, allCatalogMovies, initialEditions]);

  const activeChannel = selectedEdition || movie;

  useEffect(() => {
    if (!movie || !isOpen) {
      setRatings(null);
      setImgError(false);
      return;
    }

    let isMounted = true;
    setIsLoadingRatings(true);

    const titleForRatings = parsed?.canonicalTitle || movie.name;
    const yearForRatings = movie.year || parsed?.extractedYear;

    StalkerApi.getMediaRatings(titleForRatings, yearForRatings, 'movie')
      .then((res: MediaRatings | null) => {
        if (isMounted) {
          setRatings(res);
        }
      })
      .catch(() => {
        if (isMounted) setRatings(null);
      })
      .finally(() => {
        if (isMounted) setIsLoadingRatings(false);
      });

    return () => {
      isMounted = false;
    };
  }, [movie, isOpen, parsed]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !movie || !activeChannel) return null;

  const currentEditionParsed = parseMediaTitle(activeChannel.name);
  const displayTitle = parsed?.canonicalTitle || movie.name;
  const releaseYear = movie.year || parsed?.extractedYear;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="movie-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-2xl animate-in fade-in duration-200"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-3xl bg-[#121114] border border-white/[0.12] rounded-3xl shadow-[0_40px_100px_rgba(0,0,0,0.95)] overflow-hidden flex flex-col"
      >
        {/* Full-Bleed Ambient Backdrop Glow */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden select-none" aria-hidden="true">
          {activeChannel.logo && !imgError && (
            <img
              src={activeChannel.logo}
              alt=""
              className="w-full h-80 object-cover filter blur-3xl opacity-20 scale-125 translate-y-[-20%]"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#121114]/90 to-[#121114]" />
        </div>

        {/* Floating Top Close Button */}
        <button
          onClick={onClose}
          aria-label="Close movie details"
          className="absolute top-5 right-5 w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.18] text-white/70 hover:text-white flex items-center justify-center transition-all z-30 focus-visible:ring-2 focus-visible:ring-white/50 focus-visible:outline-none"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Content Container */}
        <div className="relative z-10 p-6 sm:p-8 flex flex-col md:flex-row gap-6 lg:gap-8 items-start">
          {/* Poster Card */}
          <div className="w-32 sm:w-44 aspect-[2/3] rounded-2xl overflow-hidden bg-white/[0.04] border border-white/[0.14] shadow-[0_20px_50px_rgba(0,0,0,0.8)] shrink-0 select-none">
            {activeChannel.logo && !imgError ? (
              <img
                src={activeChannel.logo}
                alt={displayTitle}
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-white/30">
                <Film className="w-10 h-10 mb-2" />
                <span className="text-[10px] uppercase font-mono tracking-wider">Movie</span>
              </div>
            )}
          </div>

          {/* Info Column */}
          <div className="flex-1 min-w-0 flex flex-col justify-between">
            <div>
              {/* Badges */}
              <div className="flex flex-wrap items-center gap-2 mb-2.5">
                <span className="px-2.5 py-0.5 rounded-full bg-blue-500/20 border border-blue-500/40 text-blue-300 text-[10px] font-bold tracking-wider uppercase">
                  Feature Film
                </span>
                {activeChannel.hd && (
                  <span className="px-2 py-0.5 rounded-full bg-white/[0.08] text-white/80 text-[10px] font-bold">
                    HD
                  </span>
                )}
                {releaseYear && (
                  <div className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/[0.06] text-white/80 text-[11px] font-semibold tabular-nums">
                    <Calendar className="w-3 h-3 text-white/50" />
                    <span>{releaseYear}</span>
                  </div>
                )}
                {/* Active Audio / Language Badge */}
                <div className="flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/[0.08] border border-white/[0.1] text-white text-[11px] font-medium">
                  <span>{currentEditionParsed.language.flag}</span>
                  <span>{currentEditionParsed.language.name}</span>
                </div>
              </div>

              {/* Title */}
              <h2
                id="movie-modal-title"
                className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white tracking-tight leading-tight mb-2"
              >
                {displayTitle}
              </h2>

              {/* Plot */}
              <p className="text-xs sm:text-sm text-white/75 line-clamp-3 leading-relaxed mb-4">
                {activeChannel.cur_playing_desc ||
                  activeChannel.cur_playing ||
                  'High definition feature presentation available on demand with master audio.'}
              </p>

              {/* Verified Ratings HUD (Screenshot 1) */}
              <div className="mb-4 max-w-md">
                <RatingsCard ratings={ratings} isLoading={isLoadingRatings} compact />
              </div>

              {/* Audio & Language Track Selector */}
              {availableEditions.length > 1 && (
                <div className="mb-5 bg-white/[0.03] p-3 rounded-2xl border border-white/[0.08]">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-white/40 block mb-2 flex items-center gap-1.5">
                    <Globe className="w-3 h-3 text-[var(--theme-accent)]" />
                    <span>Audio & Language Tracks ({availableEditions.length})</span>
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {availableEditions.map((ed) => {
                      const isSelected = activeChannel.id === ed.channel.id;
                      return (
                        <button
                          key={ed.channel.id}
                          type="button"
                          onClick={() => setSelectedEdition(ed.channel)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 border transition-all ${
                            isSelected
                              ? 'bg-white text-black border-white shadow-md'
                              : 'bg-white/[0.06] hover:bg-white/[0.12] text-white/70 hover:text-white border-white/[0.08]'
                          }`}
                        >
                          <span>{ed.flag}</span>
                          <span>{ed.language}</span>
                          {ed.quality && (
                            <span className="text-[9px] px-1 py-0.2 rounded bg-black/30 font-mono">
                              {ed.quality}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {/* Primary Action Buttons */}
            <div className="flex items-center gap-3 pt-1">
              <button
                onClick={() => {
                  onPlay(activeChannel);
                  onClose();
                }}
                className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-white/90 text-black font-semibold text-xs sm:text-sm transition-all shadow-lg active:scale-95 cursor-pointer focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
              >
                <Play className="w-4 h-4 fill-black" />
                <span>Play {currentEditionParsed.language.flag} {currentEditionParsed.language.name}</span>
              </button>

              {onToggleFavorite && (
                <button
                  onClick={() => onToggleFavorite(activeChannel.id)}
                  aria-label={isFavorite ? `Remove ${displayTitle} from watchlist` : `Add ${displayTitle} to watchlist`}
                  className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold transition-all focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none ${
                    isFavorite
                      ? 'bg-white/15 border-white/30 text-white'
                      : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/[0.1] text-white/80 hover:text-white'
                  }`}
                  title={isFavorite ? 'Remove from Watchlist' : 'Add to Watchlist'}
                >
                  <Bookmark className={`w-4 h-4 ${isFavorite ? 'fill-white' : ''}`} />
                  <span className="hidden sm:inline">
                    {isFavorite ? 'Watchlisted' : 'Watchlist'}
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};
