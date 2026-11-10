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
    <div className="absolute inset-y-0 right-0 z-50 w-80 bg-[#181a19] border-l border-[#2b2e2d] shadow-xl flex flex-col font-mono text-xs">
      <div className="p-3 border-b border-[#2b2e2d] flex items-center justify-between bg-[#151716]">
        <div className="flex items-center gap-2 text-[#e8eae8] font-bold">
          <Calendar className="w-3.5 h-3.5 text-[#f59e0b]" />
          <span>EPG Schedule Guide</span>
        </div>
        <button onClick={onClose} className="text-[#929895] hover:text-[#e8eae8]">
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="p-3 bg-[#151716] border-b border-[#2b2e2d] flex items-center gap-2.5">
        <div className="p-2 bg-[#1a1c1b] border border-[#2b2e2d] rounded-sm">
          <Monitor className="w-4 h-4 text-[#f59e0b]" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-[#f59e0b]">CH {channel.number}</span>
            <span className="font-display font-medium text-xs text-[#e8eae8] truncate">{channel.name}</span>
          </div>
          <p className="text-[10px] text-[#929895] mt-0.5 truncate">{channel.genre_title || 'Live Feed'}</p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {epg.length === 0 ? (
          <div className="text-center py-8 text-[#616865] text-[11px]">
            No schedule guide published for this channel.
          </div>
        ) : (
          epg.map((item, index) => {
            const isNowPlaying = index === 0;
            return (
              <div
                key={item.id}
                className={`p-2.5 border rounded-sm transition-colors duration-150 ${
                  isNowPlaying ? 'bg-[#221f17] border-[#f59e0b]' : 'bg-[#151716] border-[#252827]'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] text-[#929895] mb-1">
                  <span className="flex items-center gap-1 tabular-nums">
                    <Clock className="w-3 h-3 text-[#f59e0b]" />
                    {item.time} - {item.time_to}
                  </span>
                  {isNowPlaying && (
                    <span className="px-1 py-0.2 bg-[#f59e0b] text-[#1c1404] font-bold text-[8px] rounded-sm">
                      CURRENT
                    </span>
                  )}
                </div>

                <h5 className="font-display font-medium text-xs text-[#e8eae8]">{item.name}</h5>
                <p className="text-[11px] text-[#929895] mt-1 leading-normal font-sans">{item.descr}</p>

                {isNowPlaying && (
                  <div className="mt-2 w-full bg-[#252827] h-1 rounded-none overflow-hidden">
                    <div
                      className="h-full bg-[#f59e0b]"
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
