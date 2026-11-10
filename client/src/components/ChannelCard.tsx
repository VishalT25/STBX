import React, { useState } from 'react';
import { StalkerChannel, ViewMode } from '../types';
import { Bookmark, Play, Radio, Monitor } from 'lucide-react';

interface ChannelCardProps {
  channel: StalkerChannel;
  isSelected: boolean;
  isFavorite: boolean;
  viewMode: ViewMode;
  onSelect: (channel: StalkerChannel) => void;
  onToggleFavorite: (channelId: string) => void;
}

export const ChannelCard: React.FC<ChannelCardProps> = ({
  channel,
  isSelected,
  isFavorite,
  viewMode,
  onSelect,
  onToggleFavorite
}) => {
  const [imgError, setImgError] = useState(false);

  const handleFavClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onToggleFavorite(channel.id);
  };

  if (viewMode === 'list') {
    return (
      <div
        onClick={() => onSelect(channel)}
        className={`flex items-center justify-between p-2.5 rounded-sm cursor-pointer border transition-colors duration-150 ${
          isSelected
            ? 'bg-[#1b2523] border-[#14b8a6]'
            : 'bg-[#181d1c] hover:bg-[#1f2524] border-[#262e2c]'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-mono text-xs font-semibold w-8 text-[#14b8a6] tabular-nums">
            {String(channel.number).padStart(3, '0')}
          </span>

          <div className="w-8 h-8 rounded-sm bg-[#121515] border border-[#2b3331] flex items-center justify-center shrink-0 overflow-hidden">
            {channel.logo && !imgError ? (
              <img
                src={channel.logo}
                alt={channel.name}
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <Monitor className="w-4 h-4 text-[#8e9995]" />
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-display font-medium text-xs text-[#e3e7e5] truncate">{channel.name}</span>
              {channel.hd && (
                <span className="px-1 py-0.2 font-mono text-[9px] font-semibold bg-[#222827] text-[#14b8a6] border border-[#2b3331] rounded-sm">
                  HD
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#8e9995] truncate mt-0.5">
              {channel.cur_playing || 'Live Transmission'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0 ml-4">
          <button
            onClick={handleFavClick}
            className={`p-1.5 rounded-sm transition-colors duration-150 ${
              isFavorite ? 'text-[#14b8a6]' : 'text-[#5a6662] hover:text-[#e3e7e5]'
            }`}
            title={isFavorite ? 'Bookmarked' : 'Add Bookmark'}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isFavorite ? 'fill-[#14b8a6]' : ''}`} />
          </button>

          <button
            onClick={() => onSelect(channel)}
            className={`p-1.5 rounded-sm transition-colors duration-150 ${
              isSelected ? 'bg-[#14b8a6] text-[#042f2e]' : 'text-[#8e9995] hover:text-[#e3e7e5]'
            }`}
          >
            <Play className="w-3.5 h-3.5 fill-current" />
          </button>
        </div>
      </div>
    );
  }

  // Swiss Grid Card View - Single planar surface, no cards inside cards!
  return (
    <div
      onClick={() => onSelect(channel)}
      className={`p-3 rounded-sm cursor-pointer border transition-colors duration-150 flex flex-col justify-between ${
        isSelected
          ? 'bg-[#1b2523] border-[#14b8a6] ring-1 ring-[#14b8a6]'
          : 'bg-[#171b1a] hover:bg-[#1d2221] border-[#262e2c]'
      }`}
    >
      {/* Top Header of Cell */}
      <div className="flex items-center justify-between mb-2 pb-2 border-b border-[#242b29]">
        <span className="font-mono text-xs font-bold text-[#14b8a6] tabular-nums">
          CH {String(channel.number).padStart(3, '0')}
        </span>

        <button
          onClick={handleFavClick}
          className={`p-1 rounded-sm transition-colors duration-150 ${
            isFavorite ? 'text-[#14b8a6]' : 'text-[#5a6662] hover:text-[#e3e7e5]'
          }`}
        >
          <Bookmark className={`w-3.5 h-3.5 ${isFavorite ? 'fill-[#14b8a6]' : ''}`} />
        </button>
      </div>

      {/* Media Aspect Window */}
      <div className="relative aspect-video bg-[#121515] border border-[#2b3331] rounded-sm overflow-hidden mb-2.5 flex items-center justify-center">
        {channel.logo && !imgError ? (
          <img
            src={channel.logo}
            alt={channel.name}
            onError={() => setImgError(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-[#5a6662]">
            <Monitor className="w-6 h-6 text-[#14b8a6]/70 mb-1" />
            <span className="font-mono text-[9px] tracking-widest uppercase">FEED CH-{channel.number}</span>
          </div>
        )}

        {isSelected && (
          <div className="absolute top-2 left-2 px-1.5 py-0.5 rounded-sm bg-[#14b8a6] text-[#042f2e] font-mono text-[9px] font-bold flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-[#042f2e]"></span>
            ACTIVE
          </div>
        )}

        {channel.hd && (
          <div className="absolute bottom-2 right-2 px-1 py-0.2 bg-[#121515]/90 border border-[#2b3331] text-[#8e9995] font-mono text-[8px] font-bold rounded-sm">
            1080P
          </div>
        )}
      </div>

      {/* Info Hierarchy */}
      <div className="min-w-0">
        <h4 className="font-display font-medium text-xs text-[#e3e7e5] truncate">{channel.name}</h4>
        <p className="font-mono text-[11px] text-[#8e9995] truncate mt-1">
          {channel.cur_playing || 'Scheduled Feed'}
        </p>

        {/* Minimal Swiss Progress Rule */}
        <div className="mt-2.5 w-full bg-[#242b29] h-1 rounded-none overflow-hidden">
          <div
            className={`h-full ${isSelected ? 'bg-[#14b8a6]' : 'bg-[#3d4744]'}`}
            style={{ width: `${Math.floor(Math.random() * 40 + 35)}%` }}
          />
        </div>
      </div>
    </div>
  );
};
