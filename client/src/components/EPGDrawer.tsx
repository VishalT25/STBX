import React, { useEffect } from 'react';
import { StalkerChannel, StalkerEPGProgram } from '../types';
import { Calendar, Clock, X, Tv } from 'lucide-react';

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
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !channel) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Program guide for ${channel.name}`}
      className="absolute inset-y-0 right-0 z-50 w-80 bg-[#161518]/95 backdrop-blur-3xl border-l border-white/[0.10] shadow-[0_24px_80px_rgba(0,0,0,0.8)] flex flex-col"
    >
      <div className="p-4 border-b border-white/[0.08] flex items-center justify-between">
        <div className="flex items-center gap-2 text-white font-semibold text-xs">
          <Calendar className="w-4 h-4 text-[var(--theme-accent)]" />
          <span>Program Guide</span>
        </div>
        <button
          onClick={onClose}
          aria-label="Close program guide"
          className="p-1 rounded-full text-white/50 hover:text-white hover:bg-white/[0.08] transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      <div className="p-4 border-b border-white/[0.08] flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-white/[0.06] border border-white/[0.10] flex items-center justify-center text-[var(--theme-accent)]">
          <Tv className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-[var(--theme-accent)]">CH {channel.number}</span>
            <span className="font-semibold text-xs text-white truncate">{channel.name}</span>
          </div>
          <p className="text-[11px] text-white/60 mt-0.5 truncate">{channel.genre_title || 'Live Feed'}</p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 space-y-2">
        {epg.length === 0 ? (
          <div className="text-center py-12 text-white/60 text-xs">
            No schedule guide published for this feed.
          </div>
        ) : (
          epg.map((item, index) => {
            const isNowPlaying = index === 0;
            return (
              <div
                key={item.id}
                className={`p-3.5 border rounded-2xl transition-all ${
                  isNowPlaying
                    ? 'bg-white/[0.10] border-[var(--theme-accent)]/40 shadow-sm'
                    : 'bg-white/[0.03] border-white/[0.06]'
                }`}
              >
                <div className="flex items-center justify-between text-[11px] text-white/60 mb-1">
                  <span className="flex items-center gap-1.5 tabular-nums">
                    <Clock className="w-3 h-3 text-[var(--theme-accent)]" />
                    {item.time} – {item.time_to}
                  </span>
                  {isNowPlaying && (
                    <span className="px-2 py-0.5 bg-[var(--theme-accent)] text-white font-bold text-[9px] rounded-full">
                      Now
                    </span>
                  )}
                </div>

                <h5 className="font-semibold text-xs text-white">{item.name}</h5>
                {item.descr && (
                  <p className="text-[11px] text-white/60 mt-1 leading-relaxed">{item.descr}</p>
                )}

                {isNowPlaying && (
                  <div className="mt-2.5 w-full bg-white/10 h-1 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[var(--theme-accent)] rounded-full"
                      style={{ width: `${item.progress || 45}%` }}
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
