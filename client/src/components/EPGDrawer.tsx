import React from 'react';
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
  if (!isOpen || !channel) return null;

  return (
    <div className="absolute inset-y-0 right-0 z-50 w-96 bg-[#0B0F18]/95 backdrop-blur-2xl border-l border-white/10 shadow-2xl flex flex-col animate-in slide-in-from-right duration-200">
      {/* Header */}
      <div className="p-4 border-b border-white/10 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Calendar className="w-4 h-4 text-cyan-400" />
          <h3 className="font-semibold text-sm text-white">Program Guide (EPG)</h3>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Channel Header Banner */}
      <div className="p-4 bg-white/[0.02] border-b border-white/5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-600/30 border border-indigo-500/40 flex items-center justify-center shrink-0">
            <Tv className="w-5 h-5 text-indigo-400" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-indigo-400">CH {channel.number}</span>
              <h4 className="font-bold text-sm text-white truncate max-w-[200px]">{channel.name}</h4>
            </div>
            <p className="text-[11px] text-slate-400 mt-0.5">{channel.genre_title || 'Live Stream'}</p>
          </div>
        </div>
      </div>

      {/* Timeline items */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {epg.length === 0 ? (
          <div className="text-center py-12 text-slate-500 text-xs">
            No detailed EPG timeline data available for this channel right now.
          </div>
        ) : (
          epg.map((item, index) => {
            const isNowPlaying = index === 0;
            return (
              <div
                key={item.id}
                className={`p-3.5 rounded-xl border transition-all ${
                  isNowPlaying
                    ? 'bg-indigo-950/40 border-indigo-500/60 shadow-glow'
                    : 'bg-white/[0.02] border-white/5 hover:border-white/10'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-mono font-medium text-slate-400">
                    <Clock className="w-3 h-3 text-indigo-400" />
                    <span>{item.time} - {item.time_to}</span>
                  </div>

                  {isNowPlaying && (
                    <span className="px-2 py-0.5 rounded-md bg-indigo-600 text-[10px] font-bold text-white tracking-wider flex items-center gap-1 shadow-glow">
                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping"></span>
                      LIVE
                    </span>
                  )}
                </div>

                <h5 className="font-semibold text-sm text-white mb-1">{item.name}</h5>
                <p className="text-xs text-slate-400 leading-relaxed">{item.descr}</p>

                {isNowPlaying && (
                  <div className="mt-3">
                    <div className="flex justify-between text-[10px] text-slate-400 font-mono mb-1">
                      <span>Broadcast Progress</span>
                      <span>{item.progress || 42}%</span>
                    </div>
                    <div className="w-full bg-white/10 rounded-full h-1.5 overflow-hidden">
                      <div
                        className="bg-indigo-500 h-full rounded-full transition-all duration-500"
                        style={{ width: `${item.progress || 42}%` }}
                      />
                    </div>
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
