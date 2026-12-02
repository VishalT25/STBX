import React, { useState, useEffect } from 'react';
import { StalkerChannel } from '../types';
import { Search, X, Tv } from 'lucide-react';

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

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const filtered = channels.filter(
    c =>
      c.name.toLowerCase().includes(filter.toLowerCase()) ||
      String(c.number).includes(filter)
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Quick channel surf directory"
      className="absolute inset-y-0 left-0 z-50 w-80 bg-[#161518]/95 backdrop-blur-3xl border-r border-white/[0.10] shadow-[0_24px_80px_rgba(0,0,0,0.8)] flex flex-col"
    >
      <div className="p-4 border-b border-white/[0.08] flex items-center justify-between">
        <div className="flex items-center gap-2 text-white font-semibold text-xs">
          <Tv className="w-4 h-4 text-[var(--theme-accent)]" />
          <span>Quick Channel Surf</span>
        </div>
        <button
          onClick={onClose}
          aria-label="Close channel surf drawer"
          className="p-1 rounded-full text-white/50 hover:text-white hover:bg-white/[0.08] transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="p-3 border-b border-white/[0.08]">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-white/40 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filter}
            onChange={e => setFilter(e.target.value)}
            placeholder="Type channel or number…"
            className="w-full bg-white/[0.06] text-white placeholder-white/35 pl-9 pr-3 py-1.5 border border-white/[0.08] focus:border-[var(--theme-accent)] focus:outline-none rounded-xl text-xs transition-colors"
            autoFocus
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {filtered.map(channel => {
          const isSelected = selectedChannel?.id === channel.id;
          return (
            <button
              key={channel.id}
              onClick={() => {
                onSelectChannel(channel);
                onClose();
              }}
              className={`w-full text-left p-2.5 rounded-xl transition-all flex items-center justify-between text-xs ${
                isSelected
                  ? 'bg-[var(--theme-accent)] text-white font-semibold shadow-md shadow-[var(--theme-accent)]/25'
                  : 'text-white/80 hover:bg-white/[0.06] hover:text-white'
              }`}
            >
              <div className="flex items-center gap-2.5 truncate">
                <span className="text-[11px] w-6 opacity-60 tabular-nums">
                  {channel.number}
                </span>
                <span className="truncate">{channel.name}</span>
              </div>
              {channel.hd && (
                <span
                  className={`text-[9px] px-1.5 py-0.2 rounded-md font-bold ${
                    isSelected ? 'bg-white/20 text-white' : 'bg-white/[0.08] text-[var(--theme-accent)]'
                  }`}
                >
                  HD
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
