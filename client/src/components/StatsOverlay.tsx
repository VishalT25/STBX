import React, { useState, useEffect } from 'react';
import { PlayerStats } from '../types';
import { Activity, X, Copy, Check, Terminal, ChevronDown, ChevronUp, RefreshCw } from 'lucide-react';
import { StalkerApi } from '../services/api';

interface StatsOverlayProps {
  stats: PlayerStats;
  onClose: () => void;
  playerLogs?: string[];
}

export const StatsOverlay: React.FC<StatsOverlayProps> = ({ stats, onClose, playerLogs = [] }) => {
  const [logs, setLogs] = useState<string[]>([]);
  const [copied, setCopied] = useState<boolean>(false);
  const [showLogList, setShowLogList] = useState<boolean>(false);
  const [isLoadingLogs, setIsLoadingLogs] = useState<boolean>(false);

  // Fetch recent logs from server and merge with player logs
  const refreshLogs = async () => {
    setIsLoadingLogs(true);
    try {
      const serverLogs = await StalkerApi.getRecentLogs(10);
      const combined = [...serverLogs, ...playerLogs];
      // Keep last 10
      const last10 = combined.slice(-10);
      if (last10.length === 0) {
        // Fallback default telemetry diagnostic entries
        setLogs([
          `[${new Date().toLocaleTimeString()}] Telemetry session initialized`,
          `[${new Date().toLocaleTimeString()}] Active resolution: ${stats.resolution || '1080p60 FHD'}`,
          `[${new Date().toLocaleTimeString()}] Bitrate: ${stats.bandwidthKbps > 0 ? (stats.bandwidthKbps / 1000).toFixed(2) + ' Mbps' : 'Auto Adaptive'}`,
          `[${new Date().toLocaleTimeString()}] Buffer depth: ${stats.bufferLengthSec.toFixed(1)}s`,
          `[${new Date().toLocaleTimeString()}] Dropped frames: ${stats.droppedFrames}`,
        ]);
      } else {
        setLogs(last10);
      }
    } catch {
      setLogs(playerLogs.slice(-10));
    } finally {
      setIsLoadingLogs(false);
    }
  };

  useEffect(() => {
    refreshLogs();
  }, []);

  const handleCopyLogs = async () => {
    try {
      const textToCopy = logs.join('\n');
      await navigator.clipboard.writeText(textToCopy);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.warn('Clipboard write error:', err);
    }
  };

  return (
    <div
      role="region"
      aria-label="Stream Telemetry Diagnostics"
      className="absolute top-14 right-4 z-40 w-80 max-w-[calc(100vw-2rem)] bg-[#100f13]/90 backdrop-blur-2xl border border-white/[0.12] rounded-2xl p-4 text-xs shadow-2xl transition-all"
    >
      {/* Header */}
      <div className="flex items-center justify-between pb-2.5 mb-2.5 border-b border-white/[0.08]">
        <div className="flex items-center gap-2 font-semibold text-white">
          <Activity className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
          <span>Stream Telemetry</span>
        </div>
        <button
          onClick={onClose}
          aria-label="Close telemetry overlay"
          className="w-6 h-6 rounded-full bg-white/[0.08] hover:bg-white/[0.16] text-white/60 hover:text-white flex items-center justify-center transition-colors"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Primary Metrics Grid */}
      <div className="space-y-1.5 text-[11px] mb-3">
        <div className="flex justify-between py-1.5 px-2.5 bg-white/[0.04] rounded-xl">
          <span className="text-white/60">Buffer Duration</span>
          <span
            className={`font-semibold tabular-nums ${
              stats.bufferLengthSec > 10 ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {stats.bufferLengthSec.toFixed(1)}s
          </span>
        </div>

        <div className="flex justify-between py-1.5 px-2.5 bg-white/[0.04] rounded-xl">
          <span className="text-white/60">Bitrate</span>
          <span className="font-semibold text-white tabular-nums">
            {stats.bandwidthKbps > 0
              ? `${(stats.bandwidthKbps / 1000).toFixed(2)} Mbps`
              : 'Auto Adapt'}
          </span>
        </div>

        <div className="flex justify-between py-1.5 px-2.5 bg-white/[0.04] rounded-xl">
          <span className="text-white/60">Resolution</span>
          <span className="font-semibold text-[var(--theme-accent)]">
            {stats.resolution || '1080p60 FHD'}
          </span>
        </div>

        <div className="flex justify-between py-1.5 px-2.5 bg-white/[0.04] rounded-xl">
          <span className="text-white/60">Latency Drift</span>
          <span className="font-semibold text-sky-400 tabular-nums">
            {stats.latencySec.toFixed(2)}s
          </span>
        </div>

        <div className="flex justify-between py-1.5 px-2.5 bg-white/[0.04] rounded-xl">
          <span className="text-white/60">Dropped Frames</span>
          <span
            className={`font-semibold tabular-nums ${
              stats.droppedFrames > 0 ? 'text-rose-400' : 'text-white'
            }`}
          >
            {stats.droppedFrames}
          </span>
        </div>
      </div>

      {/* Copy Last 10 Logs Action Bar */}
      <div className="pt-2 border-t border-white/[0.08]">
        <div className="flex items-center gap-1.5">
          <button
            onClick={handleCopyLogs}
            aria-label="Copy last 10 diagnostic logs to clipboard"
            className={`flex-1 py-1.5 px-3 rounded-xl font-medium text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer shadow-sm focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none ${
              copied
                ? 'bg-emerald-600 text-white'
                : 'bg-white/10 hover:bg-white/15 text-white active:scale-98'
            }`}
            title="Copy last 10 server & player diagnostic logs to clipboard"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>Copied 10 Logs!</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 shrink-0" />
                <span>Copy Last 10 Logs</span>
              </>
            )}
          </button>

          <button
            onClick={() => setShowLogList(!showLogList)}
            aria-label={showLogList ? "Hide log viewer" : "View log stream"}
            className="p-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-white/70 hover:text-white transition-colors focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none"
            title={showLogList ? 'Hide Log Viewer' : 'View Log Stream'}
          >
            <Terminal className="w-3.5 h-3.5" />
          </button>

          <button
            onClick={refreshLogs}
            disabled={isLoadingLogs}
            aria-label="Refresh telemetry diagnostic logs"
            className="p-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-white/70 hover:text-white transition-colors disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none"
            title="Refresh Logs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoadingLogs ? 'animate-spin' : ''}`} />
          </button>
        </div>

        {/* Expandable Log Viewer */}
        {showLogList && (
          <div className="mt-2.5 p-2 bg-black/75 rounded-xl border border-white/10 max-h-44 overflow-y-auto font-mono text-[9.5px] leading-relaxed text-white/80 space-y-1 select-text scrollbar-thin">
            <div className="text-[9px] text-white/40 uppercase tracking-wider font-semibold border-b border-white/[0.06] pb-1 mb-1 flex items-center justify-between">
              <span>Log Stream (Last {logs.length})</span>
              <span>UTF-8</span>
            </div>
            {logs.length === 0 ? (
              <div className="text-white/40 italic py-2 text-center">No logs recorded yet</div>
            ) : (
              logs.map((line, idx) => (
                <div
                  key={idx}
                  className="break-all whitespace-pre-wrap font-mono text-white/75 hover:text-white"
                >
                  {line}
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
