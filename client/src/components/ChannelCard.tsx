import React, { useState, useRef, useEffect, useMemo } from 'react';
import { StalkerChannel, ViewMode } from '../types';
import { Bookmark, Play, Tv, Film, Layers, Clapperboard } from 'lucide-react';
import { ChannelLogo } from './ChannelLogo';
import { parseChannelBranding } from '../utils/channelBranding';
import { isVodChannel } from '../utils/mediaNormalization';
import { WatchProgressService } from '../services/watchProgress';

interface ChannelCardProps {
  channel: StalkerChannel;
  isSelected: boolean;
  isFavorite: boolean;
  viewMode: ViewMode;
  isMovie?: boolean;
  onSelect: (channel: StalkerChannel) => void;
  onSelectSeries?: (series: StalkerChannel) => void;
  onSelectMovie?: (movie: StalkerChannel) => void;
  onToggleFavorite: (channelId: string) => void;
}

export const ChannelCard: React.FC<ChannelCardProps> = ({
  channel,
  isSelected,
  isFavorite,
  viewMode,
  isMovie: isMovieProp,
  onSelect,
  onSelectSeries,
  onSelectMovie,
  onToggleFavorite
}) => {
  const [imgError, setImgError] = useState(false);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const branding = parseChannelBranding(channel);

  useEffect(() => {
    if (isSelected && cardRef.current) {
      cardRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [isSelected]);

  const handleFavClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onToggleFavorite(channel.id);
  };

  const isSeries = Boolean(channel.is_series);
  const isMovie = isVodChannel(channel);

  const watchProgress = useMemo(() => {
    if (!isMovie) return null;
    return WatchProgressService.getProgress(channel.id);
  }, [isMovie, channel.id]);

  const liveProgress = useMemo(() => {
    if (isMovie) return null;
    const currentProg = channel.epg?.[0];
    if (!currentProg) return null;
    try {
      const start = new Date(currentProg.time).getTime();
      const end = new Date(currentProg.time_to).getTime();
      const now = Date.now();
      if (isNaN(start) || isNaN(end) || end <= start) return null;
      if (now >= start && now <= end) {
        const pct = Math.round(((now - start) / (end - start)) * 100);
        return Math.min(100, Math.max(1, pct));
      }
    } catch {}
    return null;
  }, [isMovie, channel.epg]);

  const handleClick = () => {
    if (isSeries && onSelectSeries) {
      onSelectSeries(channel);
    } else if (isMovie && onSelectMovie) {
      onSelectMovie(channel);
    } else {
      onSelect(channel);
    }
  };

  // 1. ON-DEMAND (MOVIE / SERIES) LIST VIEW
  if (isMovie && viewMode === 'list') {
    return (
      <div
        ref={isSelected ? cardRef : undefined}
        onClick={handleClick}
        role="button"
        tabIndex={0}
        onKeyDown={e => e.key === 'Enter' && handleClick()}
        aria-label={isSeries ? `View TV Series ${channel.name}` : `Play movie ${channel.name}`}
        className={`group flex items-center justify-between p-3 rounded-2xl cursor-pointer border transition-all duration-150 ${
          isSelected
            ? 'bg-white/[0.12] border-[var(--theme-accent)] shadow-md shadow-[var(--theme-accent)]/20 ring-1 ring-[var(--theme-accent)]'
            : 'bg-[#18171b]/80 hover:bg-[#201f24] border-white/[0.08] hover:border-white/[0.14]'
        }`}
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <div className="relative w-11 h-16 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center shrink-0 overflow-hidden shadow-sm">
            {channel.logo && !imgError ? (
              <img
                src={channel.logo}
                alt={channel.name}
                loading="lazy"
                decoding="async"
                onError={() => setImgError(true)}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
            ) : isSeries ? (
              <Layers className="w-5 h-5 text-purple-400" />
            ) : (
              <Film className="w-5 h-5 text-white/60" />
            )}
            {watchProgress && watchProgress.percentage > 0 && (
              <div className="absolute inset-x-0 bottom-0 h-1 bg-black/70 overflow-hidden">
                <div
                  className="h-full bg-[var(--theme-accent)] transition-all"
                  style={{ width: `${Math.min(100, Math.max(4, watchProgress.percentage))}%` }}
                />
              </div>
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm text-white truncate">{channel.name}</span>
              {isSeries ? (
                <span className="px-1.5 py-0.5 text-[9px] font-bold tracking-wider uppercase bg-purple-500/20 text-purple-300 border border-purple-500/30 rounded-md">
                  Series
                </span>
              ) : (
                channel.hd && (
                  <span className="px-1.5 py-0.5 text-[10px] font-bold bg-white/[0.10] text-white/70 rounded-md">
                    HD
                  </span>
                )
              )}
            </div>
            <p className="text-xs text-[var(--theme-accent)] font-medium mt-0.5 truncate">
              {channel.cur_playing || (isSeries ? 'TV Series' : 'Feature Film')}
            </p>
            {channel.cur_playing_desc && (
              <p className="text-xs text-[#86868b] truncate max-w-xl mt-0.5">
                {channel.cur_playing_desc}
              </p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 ml-4">
          <button
            onClick={handleFavClick}
            aria-label={isFavorite ? `Remove ${channel.name} from watchlist` : `Add ${channel.name} to watchlist`}
            title={isFavorite ? 'In Watchlist' : 'Add to Watchlist'}
            className={`p-2 rounded-xl transition-colors ${
              isFavorite
                ? 'text-[var(--theme-accent)] bg-[var(--theme-accent)]/15'
                : 'text-white/60 hover:text-white hover:bg-white/[0.08]'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${isFavorite ? 'fill-[var(--theme-accent)]' : ''}`} />
          </button>

          <button
            onClick={handleClick}
            aria-label={isSeries ? `View series ${channel.name}` : `Play ${channel.name}`}
            className={`p-2 rounded-xl transition-all ${
              isSelected
                ? 'bg-[var(--theme-accent)] text-white shadow-sm'
                : 'bg-white/[0.08] hover:bg-white/[0.16] text-white'
            }`}
          >
            {isSeries ? (
              <Layers className="w-4 h-4" />
            ) : (
              <Play className="w-4 h-4 fill-current ml-0.5" />
            )}
          </button>
        </div>
      </div>
    );
  }

  // 2. ON-DEMAND (MOVIE / SERIES) GRID VIEW: Apple TV Poster Card
  if (isMovie) {
    return (
      <div
        ref={isSelected ? cardRef : undefined}
        onClick={handleClick}
        role="button"
        tabIndex={0}
        onKeyDown={e => e.key === 'Enter' && handleClick()}
        aria-label={isSeries ? `View series ${channel.name}` : `Play movie ${channel.name}`}
        className={`group relative rounded-2xl cursor-pointer border overflow-hidden transition-all duration-200 flex flex-col justify-between ${
          isSelected
            ? 'bg-white/[0.12] border-[var(--theme-accent)] shadow-xl shadow-[var(--theme-accent)]/25 ring-2 ring-[var(--theme-accent)]'
            : 'bg-[#18171b]/80 hover:bg-[#201f24] border-white/[0.08] hover:border-white/[0.18] hover:scale-[1.02] shadow-md hover:shadow-2xl hover:shadow-black/60'
        }`}
      >
        <div className="relative aspect-[2/3] w-full bg-[#121114] overflow-hidden flex items-center justify-center">
          {channel.logo && !imgError ? (
            <img
              src={channel.logo}
              alt={channel.name}
              loading="lazy"
              decoding="async"
              onError={() => setImgError(true)}
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            />
          ) : (
            <div className="flex flex-col items-center justify-center p-4 text-center">
              {isSeries ? (
                <Layers className="w-8 h-8 text-purple-400/60 mb-2" />
              ) : (
                <Film className="w-8 h-8 text-white/40 mb-2" />
              )}
              <span className="font-medium text-xs text-white/80 line-clamp-2">
                {channel.name}
              </span>
            </div>
          )}

          {/* Top Floating Badges */}
          <div className="absolute top-2.5 inset-x-2.5 flex items-center justify-between z-10">
            {isSeries ? (
              <span className="px-2 py-0.5 bg-purple-950/80 backdrop-blur-md text-purple-300 border border-purple-500/30 text-[10px] font-bold rounded-lg shadow-sm">
                SERIES
              </span>
            ) : (
              <span className="px-2 py-0.5 bg-black/60 backdrop-blur-md text-white/90 border border-white/[0.12] text-[10px] font-bold rounded-lg shadow-sm">
                MOVIE
              </span>
            )}

            <button
              onClick={handleFavClick}
              aria-label={isFavorite ? `Remove ${channel.name} from watchlist` : `Add ${channel.name} to watchlist`}
              title={isFavorite ? 'In Watchlist' : 'Add to Watchlist'}
              className={`p-1.5 rounded-xl bg-black/60 backdrop-blur-md border border-white/[0.12] transition-colors ${
                isFavorite ? 'text-[var(--theme-accent)]' : 'text-white/70 hover:text-white'
              }`}
            >
              <Bookmark className={`w-3.5 h-3.5 ${isFavorite ? 'fill-[var(--theme-accent)]' : ''}`} />
            </button>
          </div>

          {isSelected && (
            <div className="absolute bottom-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-[var(--theme-accent)] text-white text-[10px] font-bold shadow-md">
              <span>Playing</span>
            </div>
          )}

          {/* Gentle Bottom Fade */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent opacity-60 pointer-events-none" />

          {/* Hover Action Button */}
          <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 bg-black/30 backdrop-blur-[2px] transition-opacity duration-200">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (isSeries && onSelectSeries) {
                  onSelectSeries(channel);
                } else if (isMovie && onSelectMovie) {
                  onSelectMovie(channel);
                } else {
                  onSelect(channel);
                }
              }}
              className="px-3 py-1.5 rounded-full bg-white text-black font-semibold text-xs flex items-center gap-1.5 shadow-2xl transform group-hover:scale-105 active:scale-95 transition-transform"
            >
              {isSeries ? (
                <>
                  <Layers className="w-3.5 h-3.5" />
                  <span>View Seasons</span>
                </>
              ) : (
                <>
                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                  <span>Play Film</span>
                </>
              )}
            </button>
          </div>

          {/* Watch Progress Indicator */}
          {watchProgress && watchProgress.percentage > 0 && (
            <div className="absolute inset-x-0 bottom-0 h-1 bg-black/70 z-20 overflow-hidden">
              <div
                className="h-full bg-[var(--theme-accent)] transition-all"
                style={{ width: `${Math.min(100, Math.max(3, watchProgress.percentage))}%` }}
              />
            </div>
          )}
        </div>

        <div className="p-3 bg-white/[0.02]">
          <h4 className="font-semibold text-xs text-white truncate" title={channel.name}>
            {channel.name}
          </h4>
          <p className="text-[11px] text-[#86868b] truncate mt-0.5">
            {channel.year
              ? `${channel.year}${channel.genre_title ? ` • ${channel.genre_title}` : ''}`
              : branding.displayInfo}
          </p>
        </div>
      </div>
    );
  }

  // 3. LIVE TV LIST VIEW
  if (viewMode === 'list') {
    return (
      <div
        ref={isSelected ? cardRef : undefined}
        onClick={() => onSelect(channel)}
        role="button"
        tabIndex={0}
        onKeyDown={e => e.key === 'Enter' && onSelect(channel)}
        aria-label={`Select channel ${channel.number} ${channel.name}`}
        className={`group flex items-center justify-between p-3 rounded-2xl cursor-pointer border transition-all duration-150 ${
          isSelected
            ? 'bg-white/[0.12] border-[var(--theme-accent)] shadow-md shadow-[var(--theme-accent)]/20 ring-1 ring-[var(--theme-accent)]'
            : 'bg-[#18171b]/80 hover:bg-[#201f24] border-white/[0.08] hover:border-white/[0.14]'
        }`}
      >
        <div className="flex items-center gap-3.5 min-w-0">
          <span className="text-xs font-semibold w-7 text-white/60 tabular-nums">
            {channel.number}
          </span>

          <div className="relative shrink-0">
            <ChannelLogo channel={channel} size={40} />
            {liveProgress !== null && (
              <div className="absolute inset-x-0 bottom-0 h-0.5 bg-black/60 rounded-b overflow-hidden">
                <div
                  className="h-full bg-rose-500 transition-all"
                  style={{ width: `${liveProgress}%` }}
                />
              </div>
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-semibold text-sm text-white truncate">{channel.name}</span>
              {channel.hd && (
                <span className="px-1.5 py-0.2 text-[10px] font-bold bg-white/[0.10] text-[var(--theme-accent)] rounded-md">
                  HD
                </span>
              )}
            </div>
            <p className="text-xs text-[#86868b] truncate mt-0.5">
              {branding.displayInfo}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0 ml-4">
          <button
            onClick={handleFavClick}
            aria-label={isFavorite ? `Remove ${channel.name} from bookmarks` : `Bookmark ${channel.name}`}
            title={isFavorite ? 'Bookmarked' : 'Add Bookmark'}
            className={`p-2 rounded-xl transition-colors ${
              isFavorite
                ? 'text-[var(--theme-accent)] bg-[var(--theme-accent)]/15'
                : 'text-white/60 hover:text-white hover:bg-white/[0.08]'
            }`}
          >
            <Bookmark className={`w-4 h-4 ${isFavorite ? 'fill-[var(--theme-accent)]' : ''}`} />
          </button>

          <button
            onClick={() => onSelect(channel)}
            aria-label={`Tune to ${channel.name}`}
            className={`p-2 rounded-xl transition-all ${
              isSelected
                ? 'bg-[var(--theme-accent)] text-white shadow-sm'
                : 'bg-white/[0.08] hover:bg-white/[0.16] text-white'
            }`}
          >
            <Play className="w-4 h-4 fill-current ml-0.5" />
          </button>
        </div>
      </div>
    );
  }

  // 4. LIVE TV GRID VIEW: Apple TV Broadcast Card
  return (
    <div
      ref={isSelected ? cardRef : undefined}
      onClick={() => onSelect(channel)}
      role="button"
      tabIndex={0}
      onKeyDown={e => e.key === 'Enter' && onSelect(channel)}
      aria-label={`Select channel ${channel.number} ${channel.name}`}
      className={`group p-3.5 rounded-2xl cursor-pointer border transition-all duration-200 flex flex-col justify-between ${
        isSelected
          ? 'bg-white/[0.12] border-[var(--theme-accent)] shadow-xl shadow-[var(--theme-accent)]/25 ring-2 ring-[var(--theme-accent)]'
          : 'bg-[#18171b]/80 hover:bg-[#201f24] border-white/[0.08] hover:border-white/[0.18] hover:scale-[1.02] shadow-sm hover:shadow-xl hover:shadow-black/50'
      }`}
    >
      {/* Top Header of Card */}
      <div className="flex items-center justify-between mb-2.5">
        <span className="text-xs font-semibold text-white/60 tabular-nums">
          CH {channel.number}
        </span>

        <button
          onClick={handleFavClick}
          aria-label={isFavorite ? `Remove ${channel.name} from bookmarks` : `Bookmark ${channel.name}`}
          title={isFavorite ? 'Bookmarked' : 'Add Bookmark'}
          className={`p-1.5 rounded-lg transition-colors ${
            isFavorite ? 'text-[var(--theme-accent)]' : 'text-white/60 hover:text-white'
          }`}
        >
          <Bookmark className={`w-3.5 h-3.5 ${isFavorite ? 'fill-[var(--theme-accent)]' : ''}`} />
        </button>
      </div>

      {/* Screen Aspect Frame */}
      <div className="relative aspect-video bg-[#121114] border border-white/[0.08] rounded-xl overflow-hidden mb-3 flex items-center justify-center shadow-inner">
        {channel.logo && !imgError ? (
          <img
            src={channel.logo}
            alt={channel.name}
            loading="lazy"
            decoding="async"
            onError={() => setImgError(true)}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : branding.teamA && branding.teamB ? (
          <div className={`w-full h-full bg-gradient-to-br ${branding.gradient} flex flex-col justify-between p-2.5 relative select-none`}>
            <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px]" />
            {/* Match Category / Sport & Time Badge */}
            <div className="relative z-10 flex items-center justify-between w-full">
              <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-black/60 border border-white/10 text-[10px] font-semibold text-white/90">
                <span>{branding.sportEmoji}</span>
                <span className="truncate max-w-[100px]">{branding.sportLabel}</span>
              </div>
              {branding.timeString && (
                <span className="px-1.5 py-0.5 rounded bg-white/10 text-[9px] font-mono font-bold text-white/90 border border-white/10">
                  {branding.timeString}
                </span>
              )}
            </div>

            {/* Teams Versus Graphic */}
            <div className="relative z-10 flex items-center justify-center gap-2 text-center my-auto px-1">
              <span className="text-xs font-bold text-white tracking-tight truncate max-w-[42%] uppercase">
                {branding.teamA}
              </span>
              <span className="text-[9px] font-black text-[var(--theme-accent)] bg-black/80 px-1.5 py-0.5 rounded-full border border-white/15 shrink-0 shadow-sm">
                VS
              </span>
              <span className="text-xs font-bold text-white tracking-tight truncate max-w-[42%] uppercase">
                {branding.teamB}
              </span>
            </div>

            {/* Bottom Network Tag */}
            <div className="relative z-10 flex items-center justify-between text-[9px] text-white/50 px-0.5">
              <span className="font-mono">CH {channel.number}</span>
              <span className="font-medium text-white/60">Live Event</span>
            </div>
          </div>
        ) : (
          <div className={`w-full h-full bg-gradient-to-br ${branding.gradient} flex flex-col items-center justify-center relative p-3 text-center select-none`}>
            <div className="absolute inset-0 bg-black/35 backdrop-blur-[1px]" />
            <div className="relative z-10 flex flex-col items-center justify-center">
              <div className="w-11 h-11 rounded-2xl bg-white/[0.08] backdrop-blur-md border border-white/[0.15] flex items-center justify-center shadow-lg mb-1.5 group-hover:scale-105 transition-transform">
                <span className="text-sm font-black text-white/95 tracking-wider font-mono">
                  {branding.monogram}
                </span>
              </div>
              <span className="text-[11px] font-semibold text-white/90 truncate max-w-[130px]">
                {branding.cleanName}
              </span>
            </div>
          </div>
        )}

        {isSelected && (
          <div className="absolute top-2 left-2 z-20 px-2 py-0.5 rounded-lg bg-[var(--theme-accent)] text-white text-[10px] font-bold shadow-md">
            LIVE
          </div>
        )}

        {channel.hd && (
          <div className="absolute bottom-2 right-2 z-20 px-1.5 py-0.5 bg-black/70 backdrop-blur-md border border-white/[0.12] text-white/80 text-[9px] font-bold rounded-md">
            1080P
          </div>
        )}

        {/* Live Broadcast Timeline Progress Bar */}
        {liveProgress !== null && (
          <div className="absolute inset-x-0 bottom-0 h-1 bg-black/70 z-20 overflow-hidden">
            <div
              className="h-full bg-rose-500 transition-all"
              style={{ width: `${liveProgress}%` }}
            />
          </div>
        )}
      </div>

      {/* Channel Title & Info */}
      <div className="min-w-0">
        <h4 className="font-semibold text-xs text-white truncate">{channel.name}</h4>
        <p className="text-[11px] text-[#86868b] truncate mt-0.5">
          {branding.displayInfo}
        </p>
      </div>
    </div>
  );
};
