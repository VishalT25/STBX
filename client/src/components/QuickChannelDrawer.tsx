import React, { useState } from 'react';
import { StalkerChannel } from '../types';
import { Search, X, Tv, Radio } from 'lucide-react';

interface QuickChannelDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  channels: StalkerChannel[];
  selectedChannel: StalkerChannel | null;
  onSelectChannel: (channel: StalkerChannel) => void;
}

export const QuickChannelDrawer: React.FC<QuickChannelDrawerProps> = ({
  isOpen,
  onClose,
  channels,
  selectedChannel,
  onSelectChannel
}) => {
  const [filter, setFilter] = useState('');

  if (!isOpen) return null;

  const filtered = channels.filter(c =>
    c.name.toLowerCase().includes(filter.toLowerCase()) ||
    String(c.number).includes(filter)
  );

  return (
    <div className="absolute inset-y-0 left-0 z-50 w-80 bg-[#0B0F18]/95 backdrop-blur-2xl border-r border-white/10 shadow-2xl flex flex-col animate-in slide-in-from-left duration-200">
      {/* Header */}
      <div className="p-4 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Radio className="w-4 h-4 text-indigo-400 animate-pulse" />
          <h3 className="font-semibold text-sm text-white">Channel Surf Guide</h3>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Filter */}
      <div className="p-3 border-b border-white/5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filter}
            onChange={e => setFilter(e.target.value)}
            placeholder="Type channel or number..."
            className="w-full bg-white/5 text-xs text-white placeholder-slate-500 rounded-lg pl-8 pr-3 py-1.5 border border-white/5 focus:border-indigo-500 focus:outline-none"
            autoFocus
          />
        </div>
      </div>

      {/* Channel List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {filtered.map(channel => {
          const isSelected = selectedChannel?.id === channel.id;
          return (
            <div
              key={channel.id}
              onClick={() => {
                onSelectChannel(channel);
                onClose();
              }}
              className={`p-2.5 rounded-xl cursor-pointer flex items-center justify-between transition-colors ${
                isSelected
                  ? 'bg-indigo-600 text-white shadow-glow'
                  : 'hover:bg-white/5 text-slate-300'
              }`}
            >
              <div className="flex items-center gap-3 truncate">
                <span className="font-mono text-xs font-bold opacity-60 w-8">
                  {String(channel.number).padStart(3, '0')}
                </span>
                <div className="truncate">
                  <div className="text-xs font-semibold truncate">{channel.name}</div>
                  <div className="text-[10px] opacity-70 truncate">{channel.cur_playing || 'Live'}</div>
                </div>
              </div>

              {channel.hd && (
                <span className="text-[9px] px-1 py-0.5 rounded font-bold bg-white/10 shrink-0">
                  HD
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
