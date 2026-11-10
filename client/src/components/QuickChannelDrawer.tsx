import React, { useState } from 'react';
import { StalkerChannel } from '../types';
import { Search, X, Radio } from 'lucide-react';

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
    <div className="absolute inset-y-0 left-0 z-50 w-72 bg-[#191718] border-r border-[#30292b] shadow-xl flex flex-col font-mono text-xs">
      <div className="p-3 border-b border-[#30292b] flex items-center justify-between bg-[#161415]">
        <div className="flex items-center gap-2 text-[#eae5e6] font-bold">
          <Radio className="w-3.5 h-3.5 text-[#fb7185]" />
          <span>Quick Selector</span>
        </div>
        <button onClick={onClose} className="text-[#9a8e91] hover:text-[#eae5e6]">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-2 border-b border-[#30292b] bg-[#161415]">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[#9a8e91] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={filter}
            onChange={e => setFilter(e.target.value)}
            placeholder="Search index..."
            className="w-full bg-[#1d1a1b] text-[#eae5e6] pl-8 pr-2.5 py-1 border border-[#30292b] focus:border-[#be123c] focus:outline-none rounded-sm text-xs"
            autoFocus
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-1.5 space-y-0.5">
        {filtered.map(channel => {
          const isSelected = selectedChannel?.id === channel.id;
          return (
            <button
              key={channel.id}
              onClick={() => {
                onSelectChannel(channel);
                onClose();
              }}
              className={`w-full text-left p-2 rounded-sm transition-colors duration-150 flex items-center justify-between ${
                isSelected
                  ? 'bg-[#be123c] text-[#fff1f2] font-semibold shadow-sm'
                  : 'text-[#d4cbcd] hover:bg-[#252123] hover:text-[#eae5e6]'
              }`}
            >
              <div className="flex items-center gap-2 truncate">
                <span className="font-mono text-[10px] w-6 opacity-80 tabular-nums">
                  {String(channel.number).padStart(3, '0')}
                </span>
                <span className="truncate">{channel.name}</span>
              </div>
              {channel.hd && (
                <span className="text-[8px] px-1 py-0.2 border border-current rounded-sm font-bold">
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
