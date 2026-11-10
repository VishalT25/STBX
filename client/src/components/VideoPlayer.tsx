import React, { useEffect, useRef, useState } from 'react';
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
  Calendar,
  Radio,
  PictureInPicture2,
  RotateCcw,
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

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !streamUrl) return;

    setPlayerError(null);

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
          video.muted = true;
          setIsMuted(true);
          video.play().catch(e => console.warn('Autoplay restricted:', e));
        });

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
        if (data.fatal) {
          switch (data.type) {
            case Hls.ErrorTypes.NETWORK_ERROR:
              hls.startLoad();
              break;
            case Hls.ErrorTypes.MEDIA_ERROR:
              hls.recoverMediaError();
              break;
            default:
              setPlayerError('Stream carrier disconnected. Re-syncing...');
              hls.destroy();
              break;
          }
        }
      });
    } else if (video.canPlayType('application/vnd.apple.mpegurl') || streamUrl.endsWith('.mp4')) {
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

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setIsMuted(video.muted);
  };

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

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
  };

  const cycleAspectRatio = () => {
    const ratios: AspectRatio[] = ['16:9', 'fill', 'cover', '4:3'];
    const nextIdx = (ratios.indexOf(aspectRatio) + 1) % ratios.length;
    setAspectRatio(ratios[nextIdx]);
  };

  const getAspectClass = () => {
    switch (aspectRatio) {
      case '16:9': return 'video-fit-16-9';
      case '4:3': return 'video-fit-4-3';
      case 'fill': return 'video-fit-fill';
      case 'cover': return 'video-fit-cover';
      default: return 'video-fit-16-9';
    }
  };

  if (!channel) {
    return (
      <div className="bg-[#191718] border border-[#30292b] rounded-sm aspect-video flex flex-col items-center justify-center text-[#9a8e91] p-8">
        <Radio className="w-10 h-10 text-[#685d60] mb-2" />
        <h3 className="font-display font-medium text-xs text-[#eae5e6] uppercase tracking-wider">No Feed Selected</h3>
        <p className="font-mono text-[11px] text-[#685d60] mt-1">Select a broadcast frequency from the index to start pipeline.</p>
      </div>
    );
  }

  return (
    <div
      ref={containerRef}
      onMouseMove={handleMouseMove}
      className={`relative bg-[#0d0c0d] border border-[#30292b] rounded-sm flex items-center justify-center select-none overflow-hidden transition-colors duration-150 ${
        isFullscreen
          ? 'fixed inset-0 z-50 rounded-none w-screen h-screen'
          : isMiniPlayer
          ? 'fixed bottom-6 right-6 w-80 sm:w-96 z-40 border-[#be123c] shadow-analog-maroon'
          : 'w-full max-w-5xl max-h-[440px] aspect-video mx-auto shadow-sm'
      }`}
    >
      <video
        ref={videoRef}
        playsInline
        autoPlay
        muted={isMuted}
        className={`w-full h-full max-h-screen bg-[#0d0c0d] ${getAspectClass()}`}
        onPlay={() => setIsPlaying(true)}
        onPause={() => setIsPlaying(false)}
        onClick={togglePlay}
      />

      {/* Loading Overlay */}
      {isResolving && !isPlaying && (
        <div className="absolute inset-0 bg-[#141314]/90 flex flex-col items-center justify-center z-30 font-mono text-xs">
          <div className="w-5 h-5 border-2 border-[#be123c] border-t-transparent animate-spin mb-3"></div>
          <span className="text-[#eae5e6] uppercase tracking-wider">Acquiring Stalker Stream Feed</span>
          <span className="text-[10px] text-[#fb7185] mt-1">MAG250 Auth Handshake</span>
        </div>
      )}

      {/* Player Error */}
      {playerError && (
        <div className="absolute inset-0 bg-[#141314]/95 flex flex-col items-center justify-center z-30 p-6 text-center font-mono">
          <span className="text-xs text-[#f43f5e] font-semibold tracking-wider uppercase mb-1">Carrier Signal Loss</span>
          <p className="text-[11px] text-[#9a8e91] mb-3">{playerError}</p>
          <button
            onClick={() => {
              if (hlsRef.current && streamUrl) {
                hlsRef.current.loadSource(streamUrl);
                hlsRef.current.startLoad();
                setPlayerError(null);
              }
            }}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#be123c] text-[#fff1f2] text-xs font-semibold rounded-sm transition-colors duration-150 shadow-sm"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reconnect
          </button>
        </div>
      )}

      {/* Telemetry Stats */}
      {showStats && (
        <StatsOverlay stats={stats} onClose={() => setShowStats(false)} />
      )}

      {/* Top OSD Bar */}
      <div
        className={`absolute top-0 inset-x-0 p-3 bg-gradient-to-b from-[#141314]/95 via-[#141314]/60 to-transparent flex items-center justify-between transition-opacity duration-150 z-20 ${
          showControls ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        <div className="flex items-center gap-2.5">
          <button
            onClick={onOpenQuickDrawer}
            className="flex items-center gap-1 px-2 py-1 text-xs font-mono bg-[#1d1a1b]/90 hover:bg-[#292426] text-[#eae5e6] border border-[#30292b] rounded-sm transition-colors duration-150"
          >
            <ChevronLeft className="w-3.5 h-3.5 text-[#fb7185]" />
            <span>Index</span>
          </button>

          <div className="flex items-center gap-2">
            <span className="px-1.5 py-0.5 bg-[#be123c] text-[#fff1f2] font-mono text-xs font-bold rounded-sm tabular-nums">
              CH {String(channel.number).padStart(3, '0')}
            </span>
            <div>
              <div className="flex items-center gap-2">
                <span className="font-display font-medium text-xs text-[#eae5e6] truncate max-w-[140px] sm:max-w-xs">{channel.name}</span>
                {channel.hd && (
                  <span className="px-1 py-0.2 bg-[#252123] text-[#fb7185] border border-[#30292b] font-mono text-[8px] font-bold rounded-sm">
                    1080P
                  </span>
                )}
              </div>
              <p className="font-mono text-[10px] text-[#9a8e91] truncate max-w-[140px] sm:max-w-xs">{channel.cur_playing || 'Live Transmission'}</p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            onClick={onOpenEPG}
            className="flex items-center gap-1 px-2 py-1 text-xs font-mono text-[#d4cbcd] bg-[#1d1a1b]/90 hover:bg-[#292426] border border-[#30292b] rounded-sm transition-colors duration-150"
            title="EPG Schedule"
          >
            <Calendar className="w-3 h-3 text-[#fb7185]" />
            <span className="hidden sm:inline">Schedule</span>
          </button>

          <button
            onClick={() => setShowStats(!showStats)}
            className={`p-1.5 rounded-sm border transition-colors duration-150 ${
              showStats ? 'bg-[#be123c] text-[#fff1f2] border-[#be123c]' : 'bg-[#1d1a1b]/90 text-[#9a8e91] border-[#30292b] hover:text-[#eae5e6]'
            }`}
            title="Stream Diagnostics"
          >
            <Activity className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Bottom OSD Bar */}
      <div
        className={`absolute bottom-0 inset-x-0 p-3 bg-gradient-to-t from-[#141314]/95 via-[#141314]/60 to-transparent flex flex-col gap-2 transition-opacity duration-150 z-20 ${
          showControls ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      >
        {/* Utilitarian Progress Rule with warm maroon wine glow */}
        <div className="w-full bg-[#292426] h-0.5 rounded-none overflow-hidden">
          <div
            className="h-full bg-[#be123c] shadow-analog-maroon"
            style={{ width: `${Math.floor(Math.random() * 30 + 40)}%` }}
          />
        </div>

        {/* Controls Grid */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={onPrevChannel}
              className="p-1.5 text-[#9a8e91] hover:text-[#eae5e6] rounded-sm transition-colors duration-150"
              title="Prev (↑)"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>

            <button
              onClick={togglePlay}
              className="w-7 h-7 bg-[#be123c] text-[#fff1f2] rounded-sm flex items-center justify-center transition-colors duration-150 shadow-sm"
              title="Play / Pause (Space)"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current ml-0.5" />}
            </button>

            <button
              onClick={onNextChannel}
              className="p-1.5 text-[#9a8e91] hover:text-[#eae5e6] rounded-sm transition-colors duration-150"
              title="Next (↓)"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>

            {/* Volume */}
            <div className="flex items-center gap-1.5 ml-2 font-mono text-[10px] text-[#9a8e91]">
              <button
                onClick={toggleMute}
                className="p-1 text-[#9a8e91] hover:text-[#eae5e6]"
              >
                {isMuted || volume === 0 ? <VolumeX className="w-3.5 h-3.5 text-[#f43f5e]" /> : <Volume2 className="w-3.5 h-3.5" />}
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={isMuted ? 0 : volume}
                onChange={e => handleVolumeChange(parseFloat(e.target.value))}
                className="w-14 sm:w-16 accent-[#be123c] h-1 bg-[#292426] cursor-pointer"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              onClick={cycleAspectRatio}
              className="px-2 py-0.5 text-[10px] font-mono font-bold bg-[#1d1a1b] text-[#9a8e91] border border-[#30292b] hover:text-[#eae5e6] rounded-sm transition-colors duration-150 uppercase"
              title="Cycle Aspect Ratio"
            >
              {aspectRatio}
            </button>

            {onToggleMiniPlayer && (
              <button
                onClick={onToggleMiniPlayer}
                className="p-1.5 text-[#9a8e91] hover:text-[#eae5e6] rounded-sm transition-colors duration-150"
                title="Picture-in-Picture"
              >
                <PictureInPicture2 className="w-3.5 h-3.5" />
              </button>
            )}

            <button
              onClick={toggleFullscreen}
              className="p-1.5 text-[#9a8e91] hover:text-[#eae5e6] rounded-sm transition-colors duration-150"
              title="Fullscreen (F)"
            >
              {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
