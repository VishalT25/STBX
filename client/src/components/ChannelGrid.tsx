import React from 'react';
import { StalkerChannel, ViewMode } from '../types';
import { ChannelCard } from './ChannelCard';
import { SearchX } from 'lucide-react';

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
      <div className="flex-1 flex flex-col items-center justify-center p-12 font-mono text-xs text-[#929895]">
        <div className="w-5 h-5 border-2 border-[#f59e0b] border-t-transparent animate-spin mb-3"></div>
        <p className="tracking-wider uppercase text-[11px]">Syncing Stalker Directory</p>
      </div>
    );
  }

  if (channels.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-12 font-mono text-xs text-[#929895]">
        <div className="p-3 bg-[#181a19] border border-[#2b2e2d] rounded-sm mb-2">
          <SearchX className="w-5 h-5 text-[#616865]" />
        </div>
        <span className="font-semibold text-[#c8cdc9]">No Matching Channels in Index</span>
        <p className="text-[10px] text-[#616865] mt-1 text-center max-w-xs">
          Query returned 0 entries. Modify search filter or category.
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-4 md:px-6 pb-16 pt-2">
      {viewMode === 'grid' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-2.5">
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
        <div className="space-y-1 max-w-5xl">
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
