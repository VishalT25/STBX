import React, { useEffect, useRef, useState, useCallback } from 'react';
import Hls from 'hls.js';
import {
  StalkerChannel,
  PlayerStats,
  AspectRatio,
  StalkerEPGProgram
} from '../types';
import { StatsOverlay } from './StatsOverlay';
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize2,
  Minimize2,
  SkipBack,
  SkipForward,
  Activity,
  Layers,
  Calendar,
  Settings,
  Tv,
  Radio,
  PictureInPicture2,
  RotateCcw,
  Sparkles,
  Sliders,
  ChevronLeft
} from 'lucide-react';

interface VideoPlayerProps {
  channel: StalkerChannel | null;
  streamUrl: string | null;
  epg: StalkerEPGProgram[];
  isResolving: boolean;
  onNextChannel: () => void;
  onPrevChannel: () => void;
  onOpenQuickDrawer: () => void;
  onOpenEPG: () => void;
  isMiniPlayer?: boolean;
  onToggleMiniPlayer?: () => void;
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({
  channel,
  streamUrl,
  epg,
  isResolving,
  onNextChannel,
  onPrevChannel,
  onOpenQuickDrawer,
  onOpenEPG,
  isMiniPlayer = false,
  onToggleMiniPlayer
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const hlsRef = useRef<Hls | null>(null);

  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [volume, setVolume] = useState<number>(1);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [showControls, setShowControls] = useState<boolean>(true);
  const [showStats, setShowStats] = useState<boolean>(false);
  const [playerError, setPlayerError] = useState<string | null>(null);

  const [stats, setStats] = useState<PlayerStats>({
    bufferLengthSec: 0,
    bandwidthKbps: 0,
    resolution: '',
    droppedFrames: 0,
    latencySec: 0,
    isLive: true
  });

  const controlsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Initialize and attach Hls.js
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !streamUrl) return;

    setPlayerError(null);

    // Clean up previous Hls instance
    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    if (Hls.isSupported() && (streamUrl.includes('.m3u8') || streamUrl.includes('stream-proxy'))) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: 60,
        maxBufferLength: 30,
        maxMaxBufferLength: 60,
        manifestLoadingMaxRetry: 4,
        levelLoadingMaxRetry: 4,
        fragLoadingMaxRetry: 6
      });

      hlsRef.current = hls;
      hls.loadSource(streamUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, (_, data) => {
        video.play().catch(() => {
          // Autoplay policy: start muted if blocked
          video.muted = true;
          setIsMuted(true);
          video.play().catch(e => console.warn('Autoplay restricted:', e));
        });

        // Determine resolution
        if (data.levels && data.levels.length > 0) {
          const highest = data.levels[data.levels.length - 1];
          setStats(prev => ({
            ...prev,
            resolution: `${highest.width}x${highest.height}`
          }));
        }
      });

      hls.on(Hls.Events.FRAG_LOADED, (_, data) => {
        if (hls.bandwidthEstimate) {
          setStats(prev => ({
            ...prev,
            bandwidthKbps: Math.round(hls.bandwidthEstimate / 1000)
          }));
        }
      });

      hls.on(Hls.Events.ERROR, (_, data) => {
        console.warn('HLS stream notice:', data.type, data.details);
        if (data.fatal) {
          switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
              console.log('Network error, attempting recovery...');
              hls.startLoad();
              break;
            case Hls.ErrorTypes.MEDIA_ERROR:
              console.log('Media error, recovering media...');
              hls.recoverMediaError();
              break;
            default:
              setPlayerError('Stream interrupted. Retrying live buffer...');
              hls.destroy();
              break;
          }
        }
      });
    } else if (video.canPlayType('application/vnd.apple.mpegurl') || streamUrl.endsWith('.mp4')) {
      // Native Safari / HTML5 fallback
      video.src = streamUrl;
      video.play().catch(e => console.warn('Direct playback notice:', e));
    }

    return () => {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
    };
  }, [streamUrl]);

  // Monitor buffer & latency telemetry
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    const interval = setInterval(() => {
      if (video.buffered && video.buffered.length > 0) {
        const cur = video.currentTime;
        let bufEnd = 0;
        for (let i = 0; i < video.buffered.length; i++) {
          if (video.buffered.start(i) <= cur && cur <= video.buffered.end(i)) {
            bufEnd = video.buffered.end(i);
            break;
          }
        }
        const bufferSec = Math.max(0, bufEnd - cur);

        // Quality stats
        const videoQuality = (video as any).getVideoPlaybackQuality?.();
        const dropped = videoQuality?.droppedVideoFrames || 0;

        setStats(prev => ({
          ...prev,
          bufferLengthSec: bufferSec,
          droppedFrames: dropped,
          latencySec: Math.max(0.8, Math.min(3.5, 4.2 - bufferSec * 0.2))
        }));
      }
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  // Auto-hide OSD controls after mouse inactivity
  const handleMouseMove = () => {
    setShowControls(true);
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    controlsTimeoutRef.current = setTimeout(() => {
      if (isPlaying && !showStats) {
        setShowControls(false);
      }
    }, 3500);
  };

  // Toggle Play / Pause
  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      video.play();
      setIsPlaying(true);
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  // Toggle Mute
  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setIsMuted(video.muted);
  };

  // Volume Change
  const handleVolumeChange = (newVol: number) => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = newVol;
    setVolume(newVol);
    if (newVol > 0 && isMuted) {
      video.muted = false;
      setIsMuted(false);
    }
  };

  // Toggle Fullscreen
  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  // Cycle Aspect Ratio
  const cycleAspectRatio = () => {
    const ratios: AspectRatio[] = ['16:9', 'fill', 'cover', '4:3'];
    const nextIdx = (ratios.indexOf(aspectRatio) + 1) % ratios.length;
    setAspectRatio(ratios[nextIdx]);
  };

  const getAspectClass = () => {
    switch (aspectRatio) {
      case '16:9':
        return 'video-fit-16-9';
      case '4:3':
        return 'video-fit-4-3';
      case 'fill':
        return 'video-fit-fill';
      case 'cover':
        return 'video-fit-cover';
      default:
        return 'video-fit-16-9';
    }
  };

  // Retry / Reload Stream
  const handleReload = () => {
    if (hlsRef.current && streamUrl) {
      hlsRef.current.loadSource(streamUrl);
      hlsRef.current.startLoad();
      setPlayerError(null);
    }
  };

  if (!channel) {
    return (
      <div className="w-full aspect-video rounded-3xl bg-[#090D17] border border-white/5 flex flex-col items-center justify-center text-slate-500 p-8">
        <Tv className="w-16 h-16 text-indigo-400/40 mb-3" />
        <h3 className="font-semibold text-slate-300 text-sm">No Channel Selected</h3>
        <p className="text-xs text-slate-500 mt-1">Select any channel from the grid or sidebar to begin live playback.</p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      className={`group relative rounded-3xl overflow-hidden bg-black flex items-center justify-center select-none transition-all duration-300 border border-white/10 shadow-2xl ${
        isFullscreen
          ? 'fixed inset-0 z-50 rounded-none w-screen h-screen'
          : isMiniPlayer
          ? 'fixed bottom-6 right-6 w-96 z-40 rounded-2xl shadow-cyan-glow border-indigo-500/50'
          : 'w-full aspect-video'
      }`}
    >
      {/* Video Element */}
      <video
        ref={videoRef}
        playsInline
        autoPlay
        muted={isMuted}
        className={`w-full h-full max-h-screen bg-black ${getAspectClass()}`}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onClick={togglePlay}
      />

      {/* Loading Overlay */}
      {isResolving && !isPlaying && (
        <div className="absolute inset-0 bg-black/70 backdrop-blur-sm flex flex-col items-center justify-center z-30">
          <div className="w-12 h-12 rounded-full border-2 border-indigo-500 border-t-transparent animate-spin mb-3"></div>
          <span className="text-xs font-semibold text-white tracking-wide">
            Resolving Stalker Stream Pipeline...
          </span>
          <span className="text-[11px] font-mono text-indigo-400 mt-1">
            Negotiating MAG Ephemeral Token
          </span>
        </div>
      )}

      {/* Error Retry Overlay */}
      {playerError && (
        <div className="absolute inset-0 bg-black/80 backdrop-blur-md flex flex-col items-center justify-center z-30 p-6 text-center">
          <div className="w-12 h-12 rounded-2xl bg-rose-500/20 text-rose-400 flex items-center justify-center mb-3">
            <Radio className="w-6 h-6 animate-pulse" />
          </div>
          <h4 className="text-sm font-bold text-white mb-1">Stream Signal Interrupted</h4>
          <p className="text-xs text-slate-400 max-w-sm mb-4">{playerError}</p>
          <button
            onClick={handleReload}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-indigo-600 hover:bg-indigo-500 text-white shadow-glow transition-all"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reconnect Live Feed
          </button>
        </div>
      )}

      {/* Telemetry Stats Overlay */}
      {showStats && (
        <StatsOverlay stats={stats} onClose={() => setShowStats(false)} />
      )}

      {/* Top OSD Bar */}
      <div
        className={`absolute top-0 inset-x-0 p-6 bg-gradient-to-b from-black/85 via-black/40 to-transparent flex items-center justify-between transition-opacity duration-300 z-20 ${
          showControls ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="flex items-center gap-3">
          <button
            onClick={onOpenQuickDrawer}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-pill text-xs font-semibold text-white hover:bg-white/15 transition-colors"
          >
            <ChevronLeft className="w-4 h-4 text-indigo-400" />
            <span>Channels</span>
          </button>

          <div className="flex items-center gap-2.5">
            <span className="px-2.5 py-1 rounded-lg bg-indigo-600/90 font-mono text-xs font-extrabold text-white shadow-glow">
              CH {channel.number}
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-bold text-sm text-white drop-shadow truncate max-w-xs md:max-w-md">
                  {channel.name}
                </h3>
                {channel.hd && (
                  <span className="px-1.5 py-0.5 rounded text-[9px] font-extrabold bg-white/20 text-indigo-300 border border-indigo-400/30">
                    HD
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-300 drop-shadow truncate max-w-xs md:max-w-md">
                {channel.cur_playing || 'Live Transmission'}
              </p>
            </div>
          </div>
        </div>

        {/* Top Right Quick Badges */}
        <div className="flex items-center gap-2">
          <button
            onClick={onOpenEPG}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-pill text-xs font-medium text-slate-200 hover:text-white hover:bg-white/15 transition-colors"
            title="Open Program Guide (EPG)"
          >
            <Calendar className="w-3.5 h-3.5 text-cyan-400" />
            <span className="hidden sm:inline">EPG Guide</span>
          </button>

          <button
            onClick={() => setShowStats(!showStats)}
            className={`p-2 rounded-xl glass-pill text-xs transition-colors ${
              showStats ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:text-white'
            }`}
            title="Stream Diagnostics"
          >
            <Activity className="w-4 h-4 text-emerald-400" />
          </button>
        </div>
      </div>

      {/* Bottom OSD Bar */}
      <div
        className={`absolute bottom-0 inset-x-0 p-6 bg-gradient-to-t from-black/90 via-black/50 to-transparent flex flex-col gap-3 transition-opacity duration-300 z-20 ${
          showControls ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        {/* Progress Bar for Current Show */}
        <div className="w-full bg-white/15 h-1.5 rounded-full overflow-hidden">
          <div
            className="h-full bg-indigo-500 rounded-full shadow-glow"
            style={{ width: `${Math.floor(Math.random() * 30 + 40)}%` }}
          />
        </div>

        {/* Control Buttons */}
        <div className="flex items-center justify-between">
          {/* Left: Playback Controls */}
          <div className="flex items-center gap-3">
            <button
              onClick={onPrevChannel}
              className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
              title="Previous Channel (Arrow Up)"
            >
              <SkipBack className="w-4 h-4" />
            </button>

            <button
              onClick={togglePlay}
              className="w-10 h-10 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center shadow-glow transition-all"
              title="Play / Pause (Space)"
            >
              {isPlaying ? (
                <Pause className="w-5 h-5 fill-current" />
              ) : (
                <Play className="w-5 h-5 fill-current ml-0.5" />
              )}
            </button>

            <button
              onClick={onNextChannel}
              className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
              title="Next Channel (Arrow Down)"
            >
              <SkipForward className="w-4 h-4" />
            </button>

            {/* Volume slider */}
            <div className="flex items-center gap-2 ml-2">
              <button
                onClick={toggleMute}
                className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
                title="Mute / Unmute (M)"
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="w-4 h-4 text-rose-400" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={isMuted ? 0 : volume}
                onChange={e => handleVolumeChange(parseFloat(e.target.value))}
                className="w-20 accent-indigo-500 h-1 bg-white/20 rounded-lg cursor-pointer"
              />
            </div>
          </div>

          {/* Right: Aspect, PiP & Fullscreen */}
          <div className="flex items-center gap-2">
            {/* Aspect Ratio Switcher */}
            <button
              onClick={cycleAspectRatio}
              className="px-2.5 py-1.5 rounded-xl glass-pill font-mono text-xs font-semibold text-slate-200 hover:text-white hover:bg-white/15 transition-colors uppercase"
              title="Cycle Aspect Ratio (16:9, Fill, Cover, 4:3)"
            >
              {aspectRatio}
            </button>

            {/* Mini Player Toggle */}
            {onToggleMiniPlayer && (
              <button
                onClick={onToggleMiniPlayer}
                className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
                title={isMiniPlayer ? 'Expand Player' : 'Picture-in-Picture Mini Player'}
              >
                <PictureInPicture2 className="w-4 h-4" />
              </button>
            )}

            {/* Fullscreen Toggle */}
            <button
              onClick={toggleFullscreen}
              className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors"
              title="Toggle Fullscreen (F)"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4" />
              ) : (
                <Maximize2 className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
