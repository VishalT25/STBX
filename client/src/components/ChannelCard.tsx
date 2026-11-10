import React, { useState } from 'react';
import { StalkerChannel, ViewMode } from '../types';
import { Heart, Play, Radio, Tv } from 'lucide-react';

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
        className={`group relative flex items-center justify-between p-3.5 rounded-xl cursor-pointer transition-all duration-200 border ${
          isSelected
            ? 'bg-indigo-950/40 border-indigo-500 shadow-glow'
            : 'bg-[#101726]/60 hover:bg-[#151F33] border-white/5 hover:border-indigo-500/30'
        }`}
      >
        <div className="flex items-center gap-4 min-w-0">
          {/* Channel number pill */}
          <div className="w-10 text-center font-mono text-xs font-semibold text-slate-400 group-hover:text-indigo-400">
            {String(channel.number).padStart(3, '0')}
          </div>

          {/* Logo / Icon */}
          <div className="relative w-11 h-11 rounded-lg overflow-hidden bg-slate-900 border border-white/10 flex items-center justify-center shrink-0">
            {channel.logo && !imgError ? (
              <img
                src={channel.logo}
                alt={channel.name}
                onError={() => setImgError(true)}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
            ) : (
              <Tv className="w-5 h-5 text-indigo-400" />
            )}

            {isSelected && (
              <div className="absolute inset-0 bg-indigo-600/40 flex items-center justify-center">
                <Radio className="w-5 h-5 text-white animate-pulse" />
              </div>
            )}
          </div>

          {/* Details */}
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h4 className="font-semibold text-sm text-slate-100 truncate group-hover:text-white">
                {channel.name}
              </h4>
              {channel.hd && (
                <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                  HD
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 truncate mt-0.5">
              {channel.cur_playing || 'Live Transmission'}
            </p>
          </div>
        </div>

        {/* Action icons */}
        <div className="flex items-center gap-2 shrink-0 ml-4">
          <button
            onClick={handleFavClick}
            className={`p-2 rounded-lg transition-colors ${
              isFavorite
                ? 'text-rose-400 hover:text-rose-300 bg-rose-500/10'
                : 'text-slate-500 hover:text-rose-400 hover:bg-white/5 opacity-0 group-hover:opacity-100'
            }`}
            title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
          >
            <Heart className={`w-4 h-4 ${isFavorite ? 'fill-rose-500' : ''}`} />
          </button>

          <button
            onClick={() => onSelect(channel)}
            className={`p-2 rounded-lg transition-all ${
              isSelected
                ? 'bg-indigo-600 text-white shadow-glow'
                : 'bg-white/5 text-slate-300 group-hover:bg-indigo-600 group-hover:text-white'
            }`}
          >
            <Play className="w-4 h-4 fill-current" />
          </button>
        </div>
      </div>
    );
  }

  // Grid Card View
  return (
    <div
      onClick={() => onSelect(channel)}
      className={`group relative rounded-2xl p-4 cursor-pointer transition-all duration-300 flex flex-col justify-between overflow-hidden border ${
        isSelected
          ? 'bg-gradient-to-b from-indigo-950/70 to-[#0F1626] border-indigo-500 shadow-glow ring-1 ring-indigo-500/50'
          : 'glass-card'
      }`}
    >
      {/* Top bar inside card */}
      <div className="flex items-center justify-between mb-3">
        <span className="px-2 py-0.5 font-mono text-[11px] font-semibold rounded-md bg-white/5 text-slate-400 group-hover:text-indigo-300 border border-white/5">
          CH {channel.number}
        </span>

        <button
          onClick={handleFavClick}
          className={`p-1.5 rounded-lg transition-transform active:scale-90 ${
            isFavorite
              ? 'text-rose-400 bg-rose-500/10'
              : 'text-slate-500 hover:text-rose-400 hover:bg-white/5 opacity-40 group-hover:opacity-100'
          }`}
          title={isFavorite ? 'Remove Favorite' : 'Add Favorite'}
        >
          <Heart className={`w-4 h-4 ${isFavorite ? 'fill-rose-500 text-rose-500' : ''}`} />
        </button>
      </div>

      {/* Center preview & logo */}
      <div className="relative aspect-video rounded-xl overflow-hidden bg-slate-950/80 border border-white/5 mb-3 flex items-center justify-center group-hover:border-indigo-500/30 transition-colors">
        {channel.logo && !imgError ? (
          <img
            src={channel.logo}
            alt={channel.name}
            onError={() => setImgError(true)}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="flex flex-col items-center justify-center text-slate-500">
            <Tv className="w-8 h-8 text-indigo-400/80 mb-1" />
            <span className="text-[11px] font-mono tracking-wider">AURA LIVE</span>
          </div>
        )}

        {/* Hover overlay play button */}
        <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px] opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center justify-center">
          <div className="w-11 h-11 rounded-full bg-indigo-600 text-white flex items-center justify-center shadow-glow transform translate-y-2 group-hover:translate-y-0 transition-transform">
            <Play className="w-5 h-5 fill-current ml-0.5" />
          </div>
        </div>

        {/* Selected badge */}
        {isSelected && (
          <div className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-indigo-600/90 text-white text-[10px] font-bold tracking-wider flex items-center gap-1.5 backdrop-blur-md shadow-glow">
            <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping"></span>
            NOW PLAYING
          </div>
        )}

        {channel.hd && (
          <div className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/70 text-indigo-300 text-[9px] font-extrabold tracking-wider border border-indigo-400/30 backdrop-blur-sm">
            HD 1080P
          </div>
        )}
      </div>

      {/* Info & Program details */}
      <div className="min-w-0">
        <h3 className="font-semibold text-sm text-slate-100 truncate group-hover:text-white transition-colors">
          {channel.name}
        </h3>

        <p className="text-xs text-slate-400 truncate mt-1">
          {channel.cur_playing || 'Scheduled Live Broadcast'}
        </p>

        {/* Program timeline bar */}
        <div className="mt-2.5 w-full bg-white/5 rounded-full h-1 overflow-hidden">
          <div
            className={`h-full rounded-full ${isSelected ? 'bg-indigo-500' : 'bg-slate-500/50 group-hover:bg-indigo-400/70'}`}
            style={{ width: `${Math.floor(Math.random() * 40 + 30)}%` }}
          />
        </div>
      </div>
    </div>
  );
};
