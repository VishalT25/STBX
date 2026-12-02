import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { StalkerSeries, StalkerSeason, StalkerEpisode, PortalProfile, MediaRatings, SeriesRatingsMatrix } from '../types';
import { StalkerApi } from '../services/api';
import { X, Play, Clock, Star, Film, Sparkles, Layers, BarChart3, LayoutGrid, Check, Bookmark } from 'lucide-react';
import { RatingsCard } from './RatingsCard';
import { EpisodeRatingHeatmap } from './EpisodeRatingHeatmap';

interface SeriesDetailModalProps {
  series: StalkerSeries | null;
  profile: PortalProfile;
  token: string;
  currentEpisode: StalkerEpisode | null;
  onClose: () => void;
  onSelectEpisode: (episode: StalkerEpisode, seriesTitle: string, series?: StalkerSeries, seasons?: StalkerSeason[]) => void;
}

export const SeriesDetailModal: React.FC<SeriesDetailModalProps> = ({
  series,
  profile,
  token,
  currentEpisode,
  onClose,
  onSelectEpisode,
}) => {
  const [seasons, setSeasons] = useState<StalkerSeason[]>(series?.seasons || []);
  const [selectedSeasonNum, setSelectedSeasonNum] = useState<number>(1);
  const [isLoadingEpisodes, setIsLoadingEpisodes] = useState<boolean>(false);
  const [viewTab, setViewTab] = useState<'episodes' | 'ratingsChart'>('episodes');
  const [isBookmarked, setIsBookmarked] = useState<boolean>(false);

  // Ratings & Matrix
  const [ratings, setRatings] = useState<MediaRatings | null>(null);
  const [ratingsMatrix, setRatingsMatrix] = useState<SeriesRatingsMatrix | null>(null);
  const [isLoadingRatings, setIsLoadingRatings] = useState<boolean>(false);

  useEffect(() => {
    if (!series) return;

    let isMounted = true;
    setIsLoadingRatings(true);

    // Fetch verified multi-source ratings (IMDb, Letterboxd, Rotten Tomatoes)
    StalkerApi.getMediaRatings(series.name, series.year, 'series')
      .then((r: MediaRatings | null) => {
        if (isMounted) setRatings(r);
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
  }, [series]);

  useEffect(() => {
    if (!series) return;

    if (series.seasons && series.seasons.length > 0) {
      setSeasons(series.seasons);
      setSelectedSeasonNum(series.seasons[0].seasonNumber);
      // Fetch IMDb episode matrix
      StalkerApi.getSeriesRatingsMatrix(series.name, series.seasons).then((matrix: SeriesRatingsMatrix | null) => {
        setRatingsMatrix(matrix);
      });
      return;
    }

    let isMounted = true;
    setIsLoadingEpisodes(true);

    StalkerApi.getSeriesDetails(profile, token, series.id)
      .then((res) => {
        if (!isMounted) return;
        if (res.seasons && res.seasons.length > 0) {
          setSeasons(res.seasons);
          setSelectedSeasonNum(res.seasons[0].seasonNumber);
          StalkerApi.getSeriesRatingsMatrix(series.name, res.seasons).then((matrix: SeriesRatingsMatrix | null) => {
            if (isMounted) setRatingsMatrix(matrix);
          });
        } else {
          setSeasons([]);
        }
      })
      .catch(() => {
        if (isMounted) setSeasons([]);
      })
      .finally(() => {
        if (isMounted) setIsLoadingEpisodes(false);
      });

    return () => {
      isMounted = false;
    };
  }, [series, profile, token]);

  useEffect(() => {
    if (!series) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [series, onClose]);

  // Lookup map for individual episode IMDb scores from matrix
  const episodeRatingMap = useMemo(() => {
    const map = new Map<string, number>();
    if (ratingsMatrix?.episodes) {
      ratingsMatrix.episodes.forEach((ep) => {
        map.set(`${ep.seasonNumber}-${ep.episodeNumber}`, ep.rating);
      });
    }
    return map;
  }, [ratingsMatrix]);

  if (!series) return null;

  const currentSeason = seasons.find((s) => s.seasonNumber === selectedSeasonNum) || seasons[0];
  const totalEpisodesCount = seasons.reduce((acc, s) => acc + s.episodes.length, 0);

  const formatDuration = (seconds?: number) => {
    if (!seconds) return '';
    const mins = Math.floor(seconds / 60);
    return `${mins}m`;
  };

  const getRatingBadgeColor = (score: number) => {
    if (score >= 9.0) return 'bg-[#166534] text-white border-emerald-500/40';
    if (score >= 8.5) return 'bg-[#22c55e] text-[#052e16] border-green-400/50';
    if (score >= 8.0) return 'bg-[#4ade80] text-[#052e16] border-green-300/50';
    if (score >= 7.5) return 'bg-[#facc15] text-[#422006] border-amber-300/70';
    return 'bg-[#ef4444] text-white border-red-600/50';
  };

  const handleSelectFromHeatmap = (seasonNum: number, epNum: number) => {
    const season = seasons.find((s) => s.seasonNumber === seasonNum);
    if (season) {
      const ep = season.episodes.find((e) => e.episodeNumber === epNum);
      if (ep) {
        onSelectEpisode(ep, series.name, series, seasons);
        onClose();
        return;
      }
    }

    // Fallback if not loaded yet: construct episode item
    const fallbackEp: StalkerEpisode = {
      id: `${series.id}-s${seasonNum}e${epNum}`,
      seriesId: series.id,
      seasonNumber: seasonNum,
      episodeNumber: epNum,
      name: `Episode ${epNum}`,
      cmd: '',
    };
    onSelectEpisode(fallbackEp, series.name, series, seasons);
    onClose();
  };

  // Find first episode to play or resume
  const firstPlayableEpisode = currentSeason?.episodes[0] || seasons[0]?.episodes[0];
  const isPlayingCurrentSeries = currentEpisode && seasons.some((s) => s.episodes.some((e) => e.id === currentEpisode.id));

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="series-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-2xl animate-in fade-in duration-200"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="relative w-full max-w-5xl max-h-[92vh] bg-[#121114] border border-white/[0.12] rounded-3xl shadow-[0_40px_100px_rgba(0,0,0,0.95)] overflow-hidden flex flex-col"
      >
        {/* Full-Bleed Ambient Backdrop Glow */}
        <div className="absolute inset-0 pointer-events-none overflow-hidden select-none" aria-hidden="true">
          {series.cover && (
            <img
              src={series.cover}
              alt=""
              className="w-full h-96 object-cover filter blur-3xl opacity-20 scale-125 translate-y-[-20%]"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#121114]/90 to-[#121114]" />
        </div>

        {/* Floating Top Close Button */}
        <button
          onClick={onClose}
          aria-label="Close series details"
          className="absolute top-5 right-5 w-9 h-9 rounded-full bg-white/[0.08] hover:bg-white/[0.18] text-white/70 hover:text-white flex items-center justify-center transition-all z-30 focus-visible:ring-2 focus-visible:ring-white/50 focus-visible:outline-none"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Cinematic Hero Header */}
        <div className="relative z-10 p-6 sm:p-8 border-b border-white/[0.08] flex flex-col md:flex-row gap-6 lg:gap-8 items-start">
          {/* High-Resolution Poster Card */}
          <div className="w-32 sm:w-44 aspect-[2/3] rounded-2xl overflow-hidden bg-white/[0.04] border border-white/[0.14] shadow-[0_20px_50px_rgba(0,0,0,0.8)] shrink-0 select-none">
            {series.cover ? (
              <img
                src={series.cover}
                alt={series.name}
                className="w-full h-full object-cover"
                loading="eager"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center text-white/30">
                <Film className="w-10 h-10 mb-2" />
                <span className="text-[10px] uppercase font-mono tracking-wider">Series</span>
              </div>
            )}
          </div>

          {/* Hero Metadata Column */}
          <div className="flex-1 min-w-0 flex flex-col justify-between">
            <div>
              {/* Metadata Badges */}
              <div className="flex flex-wrap items-center gap-2 mb-2.5">
                <span className="px-2.5 py-0.5 rounded-full bg-purple-500/20 border border-purple-500/40 text-purple-300 text-[10px] font-bold tracking-wider uppercase">
                  TV Series
                </span>
                {series.year && (
                  <span className="px-2.5 py-0.5 rounded-full bg-white/[0.06] text-white/80 text-[11px] font-semibold tabular-nums">
                    {series.year}
                  </span>
                )}
                {seasons.length > 0 && (
                  <div className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/[0.06] text-white/80 text-[11px] font-semibold">
                    <Layers className="w-3.5 h-3.5 text-white/60" />
                    <span>
                      {seasons.length} {seasons.length === 1 ? 'Season' : 'Seasons'}
                    </span>
                  </div>
                )}
                {totalEpisodesCount > 0 && (
                  <span className="text-xs text-[#86868b] font-medium hidden sm:inline">
                    • {totalEpisodesCount} Episodes
                  </span>
                )}
              </div>

              {/* Title */}
              <h2
                id="series-modal-title"
                className="text-2xl sm:text-3xl lg:text-4xl font-bold text-white tracking-tight leading-tight mb-3"
              >
                {series.name}
              </h2>

              {/* Synopsis */}
              <p className="text-xs sm:text-sm text-white/75 line-clamp-3 leading-relaxed max-w-2xl mb-4">
                {series.plot || 'High definition television series presentation available on demand.'}
              </p>
            </div>

            {/* Ratings HUD & Primary Actions Row */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pt-1">
              {/* Verified Ratings HUD (Screenshot 1) */}
              <div className="max-w-md w-full">
                <RatingsCard ratings={ratings} isLoading={isLoadingRatings} compact />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-3 shrink-0">
                {firstPlayableEpisode && (
                  <button
                    onClick={() => {
                      if (currentEpisode && isPlayingCurrentSeries) {
                        onSelectEpisode(currentEpisode, series.name, series, seasons);
                      } else {
                        onSelectEpisode(firstPlayableEpisode, series.name, series, seasons);
                      }
                      onClose();
                    }}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-white hover:bg-white/90 text-black font-semibold text-xs sm:text-sm transition-all shadow-lg active:scale-95 cursor-pointer focus-visible:ring-2 focus-visible:ring-white focus-visible:outline-none"
                  >
                    <Play className="w-4 h-4 fill-black" />
                    <span>
                      {isPlayingCurrentSeries ? 'Resume Current' : 'Play Episode 1'}
                    </span>
                  </button>
                )}

                <button
                  onClick={() => setIsBookmarked(!isBookmarked)}
                  aria-label={isBookmarked ? 'Remove from Watchlist' : 'Add to Watchlist'}
                  className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl border text-xs sm:text-sm font-semibold transition-all focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none ${
                    isBookmarked
                      ? 'bg-white/15 border-white/30 text-white'
                      : 'bg-white/[0.05] hover:bg-white/[0.1] border-white/[0.1] text-white/80 hover:text-white'
                  }`}
                >
                  <Bookmark className={`w-4 h-4 ${isBookmarked ? 'fill-white' : ''}`} />
                  <span className="hidden sm:inline">
                    {isBookmarked ? 'Watchlisted' : 'Watchlist'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Sticky Subnav Bar: Seasons & View Switcher */}
        <div className="relative z-10 px-6 sm:px-8 py-3 border-b border-white/[0.08] flex flex-wrap items-center justify-between gap-3 bg-[#121114]/80 backdrop-blur-md">
          {/* Season Pill Selectors */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
            {seasons.map((s) => {
              const isActive = s.seasonNumber === selectedSeasonNum;
              return (
                <button
                  key={s.seasonNumber}
                  onClick={() => {
                    setSelectedSeasonNum(s.seasonNumber);
                    if (viewTab === 'ratingsChart') {
                      // Keep viewing chart or switch
                    }
                  }}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all shrink-0 focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none ${
                    isActive
                      ? 'bg-white text-black shadow-md'
                      : 'text-white/60 hover:text-white hover:bg-white/[0.06]'
                  }`}
                >
                  Season {s.seasonNumber}
                </button>
              );
            })}
          </div>

          {/* View Mode Segmented Switcher */}
          <div className="flex items-center gap-1 p-1 bg-white/[0.04] rounded-xl border border-white/[0.08] shrink-0">
            <button
              onClick={() => setViewTab('episodes')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none ${
                viewTab === 'episodes'
                  ? 'bg-white/20 text-white shadow-sm'
                  : 'text-white/50 hover:text-white'
              }`}
            >
              <LayoutGrid className="w-3.5 h-3.5" />
              <span>Episodes</span>
            </button>
            <button
              onClick={() => setViewTab('ratingsChart')}
              className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none ${
                viewTab === 'ratingsChart'
                  ? 'bg-white/20 text-white shadow-sm'
                  : 'text-white/50 hover:text-white'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5 text-[#f5c518]" />
              <span>IMDb Chart</span>
            </button>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="relative z-10 flex-1 overflow-y-auto p-6 sm:p-8">
          {viewTab === 'ratingsChart' ? (
            ratingsMatrix ? (
              <EpisodeRatingHeatmap
                matrix={ratingsMatrix}
                onSelectEpisode={handleSelectFromHeatmap}
              />
            ) : (
              <div className="py-20 text-center text-white/50 text-xs flex flex-col items-center">
                <div className="w-7 h-7 border-2 border-white/20 border-t-[#f5c518] rounded-full animate-spin mb-3" />
                <span>Loading IMDb episode rating matrix...</span>
              </div>
            )
          ) : isLoadingEpisodes ? (
            <div className="py-20 flex flex-col items-center justify-center text-center">
              <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-[var(--theme-accent)] animate-spin mb-3" />
              <span className="text-xs font-medium text-white/60">Fetching season episodes...</span>
            </div>
          ) : !currentSeason || currentSeason.episodes.length === 0 ? (
            <div className="py-20 text-center text-white/40 text-xs">
              No episodes listed for Season {selectedSeasonNum}.
            </div>
          ) : (
            /* Cinematic 16:9 Episode Cards Grid */
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {currentSeason.episodes.map((ep) => {
                const isCurrentlyPlaying = currentEpisode?.id === ep.id;
                const score = episodeRatingMap.get(`${selectedSeasonNum}-${ep.episodeNumber}`);

                return (
                  <div
                    key={ep.id}
                    role="button"
                    tabIndex={0}
                    aria-label={`Play Season ${ep.seasonNumber || selectedSeasonNum}, Episode ${ep.episodeNumber}: ${ep.name}`}
                    onClick={() => {
                      onSelectEpisode(ep, series.name, series, seasons);
                      onClose();
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        onSelectEpisode(ep, series.name, series, seasons);
                        onClose();
                      }
                    }}
                    className={`group flex flex-col rounded-2xl p-2.5 border transition-all duration-200 cursor-pointer select-none focus-visible:ring-2 focus-visible:ring-white/50 focus-visible:outline-none ${
                      isCurrentlyPlaying
                        ? 'bg-[var(--theme-accent)]/15 border-[var(--theme-accent)] shadow-[0_8px_24px_rgba(225,29,72,0.25)]'
                        : 'bg-[#18171b]/80 hover:bg-[#201f24] border-white/[0.08] hover:border-white/[0.18] hover:shadow-xl'
                    }`}
                  >
                    {/* Widescreen 16:9 Thumbnail Preview */}
                    <div className="relative aspect-video w-full rounded-xl overflow-hidden bg-black/60 border border-white/[0.08] mb-3">
                      {ep.screenshot ? (
                        <img
                          src={ep.screenshot}
                          alt={ep.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                          loading="lazy"
                        />
                      ) : (
                        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-white/[0.04] to-transparent text-white/20">
                          <span className="text-3xl font-mono font-bold select-none">
                            {String(ep.episodeNumber).padStart(2, '0')}
                          </span>
                        </div>
                      )}

                      {/* Hover Play Button Overlay */}
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200">
                        <div className="w-11 h-11 rounded-full bg-white text-black flex items-center justify-center shadow-2xl transform scale-90 group-hover:scale-100 transition-transform">
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        </div>
                      </div>

                      {/* Top Left: Individual IMDb Rating Badge */}
                      {typeof score === 'number' && (
                        <div className="absolute top-2 left-2 flex items-center gap-1">
                          <div
                            className={`flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold tabular-nums shadow-md border ${getRatingBadgeColor(score)}`}
                          >
                            <Star className="w-2.5 h-2.5 fill-current" />
                            <span>{score.toFixed(1)}</span>
                          </div>
                        </div>
                      )}

                      {/* Bottom Right: Duration Pill */}
                      {ep.duration && (
                        <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/80 backdrop-blur-md text-[10px] text-white/80 font-mono tabular-nums">
                          {formatDuration(ep.duration)}
                        </div>
                      )}

                      {/* Now Playing Active Indicator */}
                      {isCurrentlyPlaying && (
                        <div className="absolute bottom-2 left-2 px-2 py-0.5 rounded-md bg-[var(--theme-accent)] text-white text-[10px] font-bold uppercase tracking-wider shadow-md">
                          Now Playing
                        </div>
                      )}
                    </div>

                    {/* Episode Text Content */}
                    <div className="px-1 flex-1 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center gap-2 mb-1">
                          <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-[var(--theme-accent)]">
                            EP {ep.episodeNumber}
                          </span>
                        </div>

                        <h4 className="text-sm font-semibold text-white tracking-tight truncate group-hover:text-white transition-colors">
                          {ep.name}
                        </h4>

                        <p className="text-xs text-[#86868b] line-clamp-2 mt-1 leading-relaxed">
                          {ep.description || 'Full episodic presentation with uninterrupted master stream.'}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
