import React from 'react';
import { PlayerStats } from '../types';
import { Activity } from 'lucide-react';

interface StatsOverlayProps {
  stats: PlayerStats;
  onClose: () => void;
}

export const StatsOverlay: React.FC<StatsOverlayProps> = ({ stats, onClose }) => {
  return (
    <div className="absolute top-12 right-3 z-40 w-72 bg-[#161415] border border-[#30292b] rounded-sm p-3 text-xs font-mono shadow-lg">
      <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#30292b]">
        <div className="flex items-center gap-1.5 font-bold text-[#fb7185]">
          <Activity className="w-3.5 h-3.5" />
          <span className="uppercase text-[11px] tracking-wider">HLS Telemetry</span>
        </div>
        <button onClick={onClose} className="text-[#9a8e91] hover:text-[#eae5e6] px-1">✕</button>
      </div>

      <div className="space-y-1.5 text-[11px]">
        <div className="flex justify-between py-1 px-1.5 bg-[#1d1a1b] rounded-sm">
          <span className="text-[#9a8e91]">Buffer Duration</span>
          <span className={stats.bufferLengthSec > 10 ? 'text-[#fb7185] font-bold' : 'text-[#f59e0b] font-bold'}>
            {stats.bufferLengthSec.toFixed(1)}s
          </span>
        </div>

        <div className="flex justify-between py-1 px-1.5 bg-[#1d1a1b] rounded-sm">
          <span className="text-[#9a8e91]">Carrier Bitrate</span>
          <span className="text-[#eae5e6] font-bold">
            {stats.bandwidthKbps > 0 ? `${(stats.bandwidthKbps / 1000).toFixed(2)} Mbps` : 'Auto Adapt'}
          </span>
        </div>

        <div className="flex justify-between py-1 px-1.5 bg-[#1d1a1b] rounded-sm">
          <span className="text-[#9a8e91]">Resolution</span>
          <span className="text-[#fb7185] font-bold">{stats.resolution || '1080p60 FHD'}</span>
        </div>

        <div className="flex justify-between py-1 px-1.5 bg-[#1d1a1b] rounded-sm">
          <span className="text-[#9a8e91]">Live Drift</span>
          <span className="text-[#38bdf8] font-bold">{stats.latencySec.toFixed(2)}s</span>
        </div>

        <div className="flex justify-between py-1 px-1.5 bg-[#1d1a1b] rounded-sm">
          <span className="text-[#9a8e91]">Dropped Frames</span>
          <span className={stats.droppedFrames > 0 ? 'text-[#f43f5e] font-bold' : 'text-[#eae5e6]'}>
            {stats.droppedFrames}
          </span>
        </div>
      </div>
    </div>
  );
};
