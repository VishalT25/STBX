import React from 'react';
import { PlayerStats } from '../types';
import { Activity, Gauge, Monitor, Layers, Clock, Zap } from 'lucide-react';

interface StatsOverlayProps {
  stats: PlayerStats;
  onClose: () => void;
}

export const StatsOverlay: React.FC<StatsOverlayProps> = ({ stats, onClose }) => {
  return (
    <div className="absolute top-16 right-6 z-40 w-80 glass-panel rounded-2xl p-4 shadow-glass text-xs text-slate-200 border border-indigo-500/30 animate-in fade-in zoom-in-95 duration-200">
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
        <div className="flex items-center gap-2 font-semibold text-indigo-400">
          <Activity className="w-4 h-4 text-indigo-400 animate-pulse" />
          <span>Stream Diagnostics & Telemetry</span>
        </div>
        <button
          onClick={onClose}
          className="text-slate-400 hover:text-white px-2 py-0.5 rounded-md hover:bg-white/10 transition-colors"
        >
          ✕
        </button>
      </div>

      <div className="space-y-2.5 font-mono">
        <div className="flex justify-between items-center py-1 px-2 rounded bg-white/5">
          <span className="text-slate-400 flex items-center gap-1.5">
            <Gauge className="w-3.5 h-3.5 text-cyan-400" /> Buffer Health:
          </span>
          <span className={`font-medium ${stats.bufferLengthSec > 10 ? 'text-emerald-400' : 'text-amber-400'}`}>
            {stats.bufferLengthSec.toFixed(1)}s
          </span>
        </div>

        <div className="flex justify-between items-center py-1 px-2 rounded bg-white/5">
          <span className="text-slate-400 flex items-center gap-1.5">
            <Zap className="w-3.5 h-3.5 text-amber-400" /> Bitrate:
          </span>
          <span className="text-white font-medium">
            {stats.bandwidthKbps > 0 ? `${(stats.bandwidthKbps / 1000).toFixed(2)} Mbps` : 'Adaptive Auto'}
          </span>
        </div>

        <div className="flex justify-between items-center py-1 px-2 rounded bg-white/5">
          <span className="text-slate-400 flex items-center gap-1.5">
            <Monitor className="w-3.5 h-3.5 text-indigo-400" /> Resolution:
          </span>
          <span className="text-indigo-300 font-medium">
            {stats.resolution || '1080p60 FHD'}
          </span>
        </div>

        <div className="flex justify-between items-center py-1 px-2 rounded bg-white/5">
          <span className="text-slate-400 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-emerald-400" /> Live Latency:
          </span>
          <span className="text-emerald-400 font-medium">
            {stats.latencySec.toFixed(2)}s
          </span>
        </div>

        <div className="flex justify-between items-center py-1 px-2 rounded bg-white/5">
          <span className="text-slate-400 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-rose-400" /> Dropped Frames:
          </span>
          <span className={stats.droppedFrames > 0 ? 'text-rose-400' : 'text-slate-300'}>
            {stats.droppedFrames}
          </span>
        </div>
      </div>

      <div className="mt-3 pt-2 text-[10px] text-slate-500 border-t border-white/5 flex items-center justify-between">
        <span>Aura HLS Engine 1.5</span>
        <span className="flex items-center gap-1 text-emerald-400">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping"></span>
          Live Feed Active
        </span>
      </div>
    </div>
  );
};
