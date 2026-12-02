import React from 'react';
import { StalkerChannel, ViewMode } from '../types';
import { ChannelCard } from './ChannelCard';
import { SearchX, Tv, Film } from 'lucide-react';

interface ChannelGridProps {
  channels: StalkerChannel[];
  selectedChannel: StalkerChannel | null;
  favoriteIds: Set<string>;
  viewMode: ViewMode;
  isLoading: boolean;
  isMovie?: boolean;
  onSelectChannel: (channel: StalkerChannel) => void;
  onSelectSeries?: (series: StalkerChannel) => void;
  onSelectMovie?: (movie: StalkerChannel) => void;
  onToggleFavorite: (channelId: string) => void;
}

export const ChannelGrid: React.FC<ChannelGridProps> = ({
  channels,
  selectedChannel,
  favoriteIds,
  viewMode,
  isLoading,
  isMovie = false,
  onSelectChannel,
  onSelectSeries,
  onSelectMovie,
  onToggleFavorite
}) => {
  if (isLoading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-16 text-center">
        <div className="w-8 h-8 rounded-full border-2 border-white/20 border-t-[var(--theme-accent)] animate-spin mb-4" />
        <span className="text-sm font-semibold text-white">
          {isMovie ? 'Loading Movies' : 'Connecting Directory'}
        </span>
        <p className="text-xs text-[#86868b] mt-1">Retrieving latest catalog from Stalker portal</p>
      </div>
    );
  }

  if (channels.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-16 text-center">
        <div className="w-14 h-14 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center mb-3 text-white/40">
          <SearchX className="w-6 h-6" />
        </div>
        <span className="text-sm font-semibold text-white">
          {isMovie ? 'No Movies Found' : 'No Channels Found'}
        </span>
        <p className="text-xs text-[#86868b] mt-1 max-w-sm">
          No items match your active search or filter. Try typing a different title or select another category.
        </p>
      </div>
    );
  }

  return (
    <div className="w-full px-4 md:px-6 pb-24 pt-3">
      {viewMode === 'grid' ? (
        <div
          className={
            isMovie
              ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 gap-4'
              : 'grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-3.5'
          }
        >
          {channels.map(channel => (
            <ChannelCard
              key={channel.id}
              channel={channel}
              isSelected={selectedChannel?.id === channel.id}
              isFavorite={favoriteIds.has(channel.id)}
              viewMode="grid"
              isMovie={isMovie}
              onSelect={onSelectChannel}
              onSelectSeries={onSelectSeries}
              onSelectMovie={onSelectMovie}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </div>
      ) : (
        <div className="space-y-1.5 max-w-5xl">
          {channels.map(channel => (
            <ChannelCard
              key={channel.id}
              channel={channel}
              isSelected={selectedChannel?.id === channel.id}
              isFavorite={favoriteIds.has(channel.id)}
              viewMode="list"
              isMovie={isMovie}
              onSelect={onSelectChannel}
              onSelectSeries={onSelectSeries}
              onSelectMovie={onSelectMovie}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </div>
      )}
    </div>
  );
};
