import React from 'react';
import { StalkerChannel, ViewMode } from '../types';
import { ChannelCard } from './ChannelCard';
import { SearchX, Radio } from 'lucide-react';

interface ChannelGridProps {
  channels: StalkerChannel[];
  selectedChannel: StalkerChannel | null;
  favoriteIds: Set<string>;
  viewMode: ViewMode;
  isLoading: boolean;
  onSelectChannel: (channel: StalkerChannel) => void;
  onToggleFavorite: (channelId: string) => void;
}

export const ChannelGrid: React.FC<ChannelGridProps> = ({
  channels,
  selectedChannel,
  favoriteIds,
  viewMode,
  isLoading,
  onSelectChannel,
  onToggleFavorite
}) => {
  if (isLoading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-12 text-slate-400">
        <div className="relative w-16 h-16 mb-4">
          <div className="absolute inset-0 rounded-full border-2 border-indigo-500/20 animate-ping"></div>
          <div className="w-16 h-16 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin flex items-center justify-center">
            <Radio className="w-6 h-6 text-indigo-400 animate-pulse" />
          </div>
        </div>
        <p className="text-sm font-medium text-slate-300">Synchronizing Stalker Channel Directory...</p>
        <p className="text-xs text-slate-500 mt-1">Negotiating MAG headers and fetching categories</p>
      </div>
    );
  }

  if (channels.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-12 text-slate-400">
        <div className="w-16 h-16 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center mb-4 text-slate-500">
          <SearchX className="w-8 h-8" />
        </div>
        <h3 className="text-base font-semibold text-slate-200">No Channels Found</h3>
        <p className="text-xs text-slate-400 mt-1 text-center max-w-sm">
          No channels match your current search criteria or category filter. Try clearing your search or switching categories.
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-6 pb-24 pt-2">
      {viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-4">
          {channels.map(channel => (
            <ChannelCard
              key={channel.id}
              channel={channel}
              isSelected={selectedChannel?.id === channel.id}
              isFavorite={favoriteIds.has(channel.id)}
              viewMode="grid"
              onSelect={onSelectChannel}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </div>
      ) : (
        <div className="space-y-2 max-w-5xl mx-auto">
          {channels.map(channel => (
            <ChannelCard
              key={channel.id}
              channel={channel}
              isSelected={selectedChannel?.id === channel.id}
              isFavorite={favoriteIds.has(channel.id)}
              viewMode="list"
              onSelect={onSelectChannel}
              onToggleFavorite={onToggleFavorite}
            />
          ))}
        </div>
      )}
    </div>
  );
};
