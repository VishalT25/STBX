import React, { useState } from 'react';
import { StalkerChannel, ViewMode } from '../types';
import { Bookmark, Play, Monitor } from 'lucide-react';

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
            ? 'bg-[#26161b] border-[#be123c]'
            : 'bg-[#191718] hover:bg-[#201d1f] border-[#292426]'
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className="font-mono text-xs font-semibold w-8 text-[#fb7185] tabular-nums">
            {String(channel.number).padStart(3, '0')}
          </span>

          <div className="w-8 h-8 rounded-sm bg-[#141314] border border-[#30292b] flex items-center justify-center shrink-0 overflow-hidden">
            {channel.logo && !imgError ? (
              <img
                src={channel.logo}
                alt={channel.name}
                onError={() => setImgError(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <Monitor className="w-4 h-4 text-[#9a8e91]" />
            )}
          </div>

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-display font-medium text-xs text-[#eae5e6] truncate">{channel.name}</span>
              {channel.hd && (
                <span className="px-1 py-0.2 font-mono text-[9px] font-semibold bg-[#252123] text-[#fb7185] border border-[#30292b] rounded-sm">
                  HD
                </span>
              )}
            </div>
            <p className="text-[11px] text-[#9a8e91] truncate mt-0.5">
              {channel.cur_playing || 'Live Transmission'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0 ml-4">
          <button
            onClick={handleFavClick}
            className={`p-1.5 rounded-sm transition-colors duration-150 ${
              isFavorite ? 'text-[#be123c]' : 'text-[#685d60] hover:text-[#eae5e6]'
            }`}
            title={isFavorite ? 'Bookmarked' : 'Add Bookmark'}
          >
            <Bookmark className={`w-3.5 h-3.5 ${isFavorite ? 'fill-[#be123c]' : ''}`} />
          </button>

          <button
            onClick={() => onSelect(channel)}
            className={`p-1.5 rounded-sm transition-colors duration-150 ${
              isSelected ? 'bg-[#be123c] text-[#fff1f2]' : 'text-[#9a8e91] hover:text-[#eae5e6]'
            }`}
          >
            <Play className="w-3.5 h-3.5 fill-current" />
          </button>
        </div>
      </div>
    );
  }

  // Swiss Grid Card View - Single planar surface, warm maroon / wine red glow
  return (
    <div
      onClick={() => onSelect(channel)}
      className={`p-3 rounded-sm cursor-pointer border transition-colors duration-150 flex flex-col justify-between ${
        isSelected
          ? 'bg-[#26161b] border-[#be123c] shadow-analog-maroon ring-1 ring-[#be123c]/50'
          : 'bg-[#191718] hover:bg-[#201d1f] border-[#292426]'
      }`}
    >
      {/* Top Header of Cell */}
      <div className="flex items-center justify-between mb-2 pb-2 border-b border-[#292426]">
        <span className="font-mono text-xs font-bold text-[#fb7185] tabular-nums">
          CH {String(channel.number).padStart(3, '0')}
        </span>

        <button
          onClick={handleFavClick}
          className={`p-1 rounded-sm transition-colors duration-150 ${
            isFavorite ? 'text-[#be123c]' : 'text-[#685d60] hover:text-[#eae5e6]'
          }`}
        >
          <Bookmark className={`w-3.5 h-3.5 ${isFavorite ? 'fill-[#be123c]' : ''}`} />
        </button>
      </div>

      {/* Media Aspect Window */}
      <div className="relative aspect-video bg-[#141314] border border-[#30292b] rounded-sm overflow-hidden mb-2.5 flex items-center justify-center">
        {channel.logo && !imgError ? (
          <img
            src={channel.logo}
            alt={channel.name}
            onError={() => setImgError(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-[#685d60]">
            <Monitor className="w-6 h-6 text-[#be123c]/70 mb-1" />
            <span className="font-mono text-[9px] tracking-widest uppercase">FEED CH-{channel.number}</span>
          </div>
        )}

        {isSelected && (
          <div className="absolute top-2 left-2 px-1.5 py-0.5 rounded-sm bg-[#be123c] text-[#fff1f2] font-mono text-[9px] font-bold flex items-center gap-1 shadow-sm">
            <span className="w-1.5 h-1.5 rounded-full bg-[#fff1f2]"></span>
            ACTIVE
          </div>
        )}

        {channel.hd && (
          <div className="absolute bottom-2 right-2 px-1 py-0.2 bg-[#141314]/90 border border-[#30292b] text-[#9a8e91] font-mono text-[8px] font-bold rounded-sm">
            1080P
          </div>
        )}
      </div>

      {/* Info Hierarchy */}
      <div className="min-w-0">
        <h4 className="font-display font-medium text-xs text-[#eae5e6] truncate">{channel.name}</h4>
        <p className="font-mono text-[11px] text-[#9a8e91] truncate mt-1">
          {channel.cur_playing || 'Scheduled Feed'}
        </p>

        {/* Minimal Swiss Progress Rule */}
        <div className="mt-2.5 w-full bg-[#292426] h-1 rounded-none overflow-hidden">
          <div
            className={`h-full ${isSelected ? 'bg-[#be123c]' : 'bg-[#453a3d]'}`}
            style={{ width: `${Math.floor(Math.random() * 40 + 35)}%` }}
          />
        </div>
      </div>
    </div>
  );
};
