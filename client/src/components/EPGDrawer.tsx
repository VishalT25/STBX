import React from 'react';
import { StalkerChannel, StalkerEPGProgram } from '../types';
import { Calendar, Clock, X, Monitor } from 'lucide-react';

interface EPGDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  channel: StalkerChannel | null;
  epg: StalkerEPGProgram[];
}

export const EPGDrawer: React.FC<EPGDrawerProps> = ({
  isOpen,
  onClose,
  channel,
  epg
}) => {
  if (!isOpen || !channel) return null;

  return (
    <div className="absolute inset-y-0 right-0 z-50 w-80 bg-[#191718] border-l border-[#30292b] shadow-xl flex flex-col font-mono text-xs">
      <div className="p-3 border-b border-[#30292b] flex items-center justify-between bg-[#161415]">
        <div className="flex items-center gap-2 text-[#eae5e6] font-bold">
          <Calendar className="w-3.5 h-3.5 text-[#fb7185]" />
          <span>EPG Schedule Guide</span>
        </div>
        <button onClick={onClose} className="text-[#9a8e91] hover:text-[#eae5e6]">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3 bg-[#161415] border-b border-[#30292b] flex items-center gap-2.5">
        <div className="p-2 bg-[#1d1a1b] border border-[#30292b] rounded-sm">
          <Monitor className="w-4 h-4 text-[#fb7185]" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-[#fb7185]">CH {channel.number}</span>
            <span className="font-display font-medium text-xs text-[#eae5e6] truncate">{channel.name}</span>
          </div>
          <p className="text-[10px] text-[#9a8e91] mt-0.5 truncate">{channel.genre_title || 'Live Feed'}</p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {epg.length === 0 ? (
          <div className="text-center py-8 text-[#685d60] text-[11px]">
            No schedule guide published for this channel.
          </div>
        ) : (
          epg.map((item, index) => {
            const isNowPlaying = index === 0;
            return (
              <div
                key={item.id}
                className={`p-2.5 border rounded-sm transition-colors duration-150 ${
                  isNowPlaying ? 'bg-[#26161b] border-[#be123c]' : 'bg-[#161415] border-[#292426]'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] text-[#9a8e91] mb-1">
                  <span className="flex items-center gap-1 tabular-nums">
                    <Clock className="w-3 h-3 text-[#fb7185]" />
                    {item.time} - {item.time_to}
                  </span>
                  {isNowPlaying && (
                    <span className="px-1 py-0.2 bg-[#be123c] text-[#fff1f2] font-bold text-[8px] rounded-sm">
                      CURRENT
                    </span>
                  )}
                </div>

                <h5 className="font-display font-medium text-xs text-[#eae5e6]">{item.name}</h5>
                <p className="text-[11px] text-[#9a8e91] mt-1 leading-normal font-sans">{item.descr}</p>

                {isNowPlaying && (
                  <div className="mt-2 w-full bg-[#292426] h-1 rounded-none overflow-hidden">
                    <div
                      className="h-full bg-[#be123c]"
                      style={{ width: `${item.progress || 42}%` }}
                    />
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
