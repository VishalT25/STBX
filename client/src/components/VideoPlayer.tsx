import React, { useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  StalkerChannel,
  PlayerStats,
  AspectRatio,
  StalkerEPGProgram,
  SubtitleTrack,
  SubtitleStyle,
  MediaType
} from '../types';
import { StatsOverlay } from './StatsOverlay';
import { SubtitleCustomizerModal } from './SubtitleCustomizerModal';
import { SubtitleCue, parseSubtitleCues, getActiveCueText } from '../utils/subtitleEngine';
import { StalkerApi } from '../services/api';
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
  PictureInPicture2,
  RotateCcw,
  RotateCw,
  ChevronLeft,
  Tv,
  Film,
  Radio,
  Airplay,
  Subtitles,
  Check,
  Upload,
  Sliders,
  Globe,
  Moon,
  Gauge,
  X
} from 'lucide-react';
import { WatchProgressService } from '../services/watchProgress';

interface VideoPlayerProps {
  channel: StalkerChannel | null;
  streamUrl: string | null;
  epg: StalkerEPGProgram[];
  isResolving: boolean;
  isMovie?: boolean;
  isSeries?: boolean;
  mediaType?: MediaType;
  onNextChannel: () => void;
  onPrevChannel: () => void;
  onRecallChannel?: () => void;
  hasPreviousChannel?: boolean;
  nextEpisodeTitle?: string;
  onPlayNextEpisode?: () => void;
  onOpenQuickDrawer: () => void;
  onOpenEPG: () => void;
  onOpenShortcuts?: () => void;
  isMiniPlayer?: boolean;
  onToggleMiniPlayer?: () => void;
}

function sanitizeSubtitle(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/&#10;|\n|\r/g, '<br/>');
}

function isApplePlatform(): boolean {
  return (
    typeof navigator !== 'undefined' &&
    /Macintosh|Mac OS X|iPhone|iPad|iPod/i.test(navigator.userAgent)
  );
}

export const VideoPlayer: React.FC<VideoPlayerProps> = ({
  channel,
  streamUrl,
  epg,
  isResolving,
  isMovie: isMovieProp,
  isSeries,
  mediaType,
  onNextChannel,
  onPrevChannel,
  onRecallChannel,
  hasPreviousChannel = false,
  nextEpisodeTitle,
  onPlayNextEpisode,
  onOpenQuickDrawer,
  onOpenEPG,
  onOpenShortcuts,
  isMiniPlayer = false,
  onToggleMiniPlayer
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const hlsRef = useRef<Hls | null>(null);

  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [isBuffering, setIsBuffering] = useState<boolean>(false);
  const bufferTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [volume, setVolume] = useState<number>(1);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [aspectRatio, setAspectRatio] = useState<AspectRatio>('16:9');
  const [showControls, setShowControls] = useState<boolean>(true);
  const [showStats, setShowStats] = useState<boolean>(false);
  const [playerError, setPlayerError] = useState<string | null>(null);

  // VOD / Movie Playback State
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [isSeeking, setIsSeeking] = useState<boolean>(false);
  const [liveLagSec, setLiveLagSec] = useState<number>(0);

  // AirPlay & Screen Mirroring State
  const isApple = isApplePlatform();
  const [isAirPlayAvailable, setIsAirPlayAvailable] = useState<boolean>(isApple);
  const [isCasting, setIsCasting] = useState<boolean>(false);
  const [airPlayHandoff, setAirPlayHandoff] = useState<boolean>(true);
  const [castNotice, setCastNotice] = useState<string | null>(null);
  const pausedAtWallTimeRef = useRef<number | null>(null);

  // Subtitles / Closed Captions State
  const [subtitleTracks, setSubtitleTracks] = useState<SubtitleTrack[]>([]);
  const [selectedSubtitleTrack, setSelectedSubtitleTrack] = useState<number>(-1);
  const [showSubtitleMenu, setShowSubtitleMenu] = useState<boolean>(false);
  const [isSubtitleModalOpen, setIsSubtitleModalOpen] = useState<boolean>(false);
  const [subtitleModalTab, setSubtitleModalTab] = useState<'style' | 'search' | 'upload'>('style');
  const [activeCueText, setActiveCueText] = useState<string>('');
  const inMemoryCuesRef = useRef<Map<number, SubtitleCue[]>>(new Map());

  // Playback Speed State (0.75x, 1x, 1.25x, 1.5x, 2x)
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [showSpeedMenu, setShowSpeedMenu] = useState<boolean>(false);

  // Sleep Timer State (null = off, 15, 30, 45, 60, -1 = end of media)
  const [sleepMinutes, setSleepMinutes] = useState<number | null>(null);
  const [sleepRemainingSec, setSleepRemainingSec] = useState<number | null>(null);
  const [showSleepMenu, setShowSleepMenu] = useState<boolean>(false);

  // Resume Playback Prompt State
  const [resumePrompt, setResumePrompt] = useState<{ time: number; formatted: string } | null>(null);

  // Auto-play Next Episode State
  const [autoPlayCountdown, setAutoPlayCountdown] = useState<number | null>(null);
  const [autoPlayDismissed, setAutoPlayDismissed] = useState<boolean>(false);
  const [playerLogs, setPlayerLogs] = useState<string[]>([]);

  const addPlayerLog = (msg: string) => {
    const ts = new Date().toISOString().substring(11, 23);
    setPlayerLogs((prev) => {
      const line = `[${ts}] [PLAYER] ${msg}`;
      return [...prev.slice(-24), line];
    });
  };
  const [subtitleStyle, setSubtitleStyle] = useState<SubtitleStyle>(() => {
    try {
      const saved = localStorage.getItem('stbx_subtitle_style');
      if (saved) return JSON.parse(saved);
    } catch {}
    return {
      color: 'white',
      size: 'md',
      position: 'bottom',
      background: 'pill',
      syncOffsetSec: 0,
    };
  });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const isMovie = isMovieProp !== undefined ? isMovieProp : Boolean(
    channel?.tv_genre_id === 'series' ||
    channel?.tv_genre_id?.startsWith('vod') ||
    channel?.cmd?.includes('/media/') ||
    channel?.cmd?.includes('episode') ||
    channel?.cmd?.includes('.mp4') ||
    channel?.cmd?.includes('.mkv') ||
    channel?.name?.includes(' • S') ||
    channel?.name?.match(/S\d+E\d+/i)
  );

  const [stats, setStats] = useState<PlayerStats>({
    bufferLengthSec: 0,
    bandwidthKbps: 0,
    resolution: '',
    droppedFrames: 0,
    latencySec: 0,
    isLive: !isMovie
  });

  // Dynamic telemetry update when stats overlay is opened
  useEffect(() => {
    if (!showStats) return;
    const updateStats = () => {
      const v = videoRef.current;
      if (!v) return;
      let buf = 0;
      if (v.buffered.length > 0) {
        buf = Math.max(0, v.buffered.end(v.buffered.length - 1) - v.currentTime);
      }
      const quality = (v as any).getVideoPlaybackQuality?.();
      setStats({
        bufferLengthSec: buf,
        bandwidthKbps: 0,
        resolution: v.videoWidth ? `${v.videoWidth}x${v.videoHeight}` : '1080p60 FHD',
        droppedFrames: quality?.droppedVideoFrames || 0,
        latencySec: Math.max(0, (v.duration || 0) - v.currentTime),
        isLive: !isMovie
      });
    };
    updateStats();
    const interval = setInterval(updateStats, 1000);
    return () => clearInterval(interval);
  }, [showStats, isMovie]);

  // Live lag tracking when paused: tracks wall-clock elapsed time behind real-time broadcast
  useEffect(() => {
    if (isPlaying || isMovie) return;
    const interval = setInterval(() => {
      if (pausedAtWallTimeRef.current) {
        const elapsed = Math.max(0, Math.floor((Date.now() - pausedAtWallTimeRef.current) / 1000));
        setLiveLagSec(elapsed);
      }
    }, 1000);
    return () => clearInterval(interval);
  }, [isPlaying, isMovie]);

  // AirPlay & W3C Remote Playback Target Detection
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;

    if (typeof (window as any).WebKitPlaybackTargetAvailabilityEvent !== 'undefined') {
      const handleAvailability = (event: any) => {
        setIsAirPlayAvailable(event.availability === 'available');
      };
      v.addEventListener('webkitplaybacktargetavailabilitychanged', handleAvailability);

      const handleTargetChange = () => {
        setIsCasting(Boolean((v as any).webkitCurrentPlaybackTargetIsWireless));
      };
      v.addEventListener('webkitcurrentplaybacktargetiswirelesschanged', handleTargetChange);

      return () => {
        v.removeEventListener('webkitplaybacktargetavailabilitychanged', handleAvailability);
        v.removeEventListener('webkitcurrentplaybacktargetiswirelesschanged', handleTargetChange);
      };
    } else if (isApple) {
      // In macOS WKWebView and Safari, AirPlay is native and supported
      setIsAirPlayAvailable(true);
    } else if ((v as any).remote) {
      setIsAirPlayAvailable(true);
    }
  }, [isApple]);

  const toggleAirPlayMode = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    setAirPlayHandoff(prev => {
      const next = !prev;
      setCastNotice(next ? 'Direct Stream enabled (beaming stream to TV)' : 'Display Mirroring enabled (mirrors video without TV takeover)');
      setTimeout(() => setCastNotice(null), 4000);
      return next;
    });
  };

  const handleAirPlayOrCast = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const v = videoRef.current;
    if (!v) return;

    if (isCasting) {
      // Toggle between Direct Stream and Display Mirroring when actively casting
      toggleAirPlayMode();
      return;
    }

    try {
      if (typeof (v as any).webkitShowPlaybackTargetPicker === 'function') {
        (v as any).webkitShowPlaybackTargetPicker();
        resetControlsTimeout();
        return;
      } else if ((v as any).remote && typeof (v as any).remote.prompt === 'function') {
        (v as any).remote.prompt().catch(() => {});
        resetControlsTimeout();
        return;
      }
    } catch (err) {
      console.warn('AirPlay/Cast picker error:', err);
    }

    setCastNotice(
      isApple
        ? 'Cast via macOS Control Center > Screen Mirroring to stream to your TV'
        : 'Use your system cast menu (e.g., Windows+K) or browser Cast to stream to your TV'
    );
    setTimeout(() => setCastNotice(null), 4500);
    resetControlsTimeout();
  };

  const controlsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Control Bar Hover & Idle Timeout Configuration from Settings
  const [controlsTimeoutSec, setControlsTimeoutSec] = useState<number>(() => {
    const v = localStorage.getItem('stbx_controls_timeout');
    return v !== null ? parseFloat(v) : 3.5;
  });
  const [mouseLeaveDelaySec, setMouseLeaveDelaySec] = useState<number>(() => {
    const v = localStorage.getItem('stbx_mouseleave_timeout');
    return v !== null ? parseFloat(v) : 1.0;
  });

  useEffect(() => {
    const handleSettingsUpdate = () => {
      const ct = localStorage.getItem('stbx_controls_timeout');
      if (ct !== null) setControlsTimeoutSec(parseFloat(ct));
      const ml = localStorage.getItem('stbx_mouseleave_timeout');
      if (ml !== null) setMouseLeaveDelaySec(parseFloat(ml));
    };

    window.addEventListener('stbx_controls_settings_changed', handleSettingsUpdate);
    window.addEventListener('storage', handleSettingsUpdate);
    return () => {
      window.removeEventListener('stbx_controls_settings_changed', handleSettingsUpdate);
      window.removeEventListener('storage', handleSettingsUpdate);
    };
  }, []);

  const resetControlsTimeout = () => {
    setShowControls(true);
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    if (controlsTimeoutSec <= 0) return; // 0 = Always visible

    controlsTimeoutRef.current = setTimeout(() => {
      if (isPlaying) {
        setShowControls(false);
      }
    }, controlsTimeoutSec * 1000);
  };

  const handleMouseLeave = () => {
    if (!isPlaying) return;
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    if (controlsTimeoutSec <= 0) return; // 0 = Always visible

    const delayMs = mouseLeaveDelaySec > 0 ? mouseLeaveDelaySec * 1000 : controlsTimeoutSec * 1000;
    controlsTimeoutRef.current = setTimeout(() => {
      if (isPlaying) {
        setShowControls(false);
      }
    }, delayMs);
  };

  useEffect(() => {
    resetControlsTimeout();
    return () => {
      if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    };
  }, [isPlaying, controlsTimeoutSec]);

  // Keyboard navigation shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement)?.tagName)) return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.code === 'ArrowUp') {
        e.preventDefault();
        onPrevChannel();
      } else if (e.code === 'ArrowDown') {
        e.preventDefault();
        onNextChannel();
      } else if (e.code === 'KeyM') {
        toggleMute();
      } else if (e.code === 'KeyF') {
        toggleFullscreen();
      } else if (e.code === 'KeyS') {
        setShowStats(prev => !prev);
      } else if (e.code === 'ArrowLeft' && isMovie) {
        handleSkip(-10);
      } else if (e.code === 'ArrowRight' && isMovie) {
        handleSkip(10);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isPlaying, isMuted, isMovie, onPrevChannel, onNextChannel]);

  // HLS stream attachment & error handling (Native Apple AVPlayer with hardware deinterlacing on WebKit, Hls.js with progressive demuxing elsewhere)
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !streamUrl) return;

    setPlayerError(null);
    setIsBuffering(false);
    setCurrentTime(0);
    setDuration(0);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    let isCleanedUp = false;

    const initHlsEngine = () => {
      if (isCleanedUp || !Hls.isSupported()) return;

      const bufferMode = localStorage.getItem('stbx_buffer_mode') || 'balanced';

      // Live streams typically have 3-4 segments (~24s). Setting liveSyncDurationCount to 2
      // centers playback safely in the middle of the sliding window, preventing edge starvation & tail dropoffs.
      let liveSyncDurationCount = 2;
      let liveMaxLatencyDurationCount = 5;
      let maxBufferLength = 30;

      if (bufferMode === 'deep-buffer') {
        liveSyncDurationCount = 2.5;
        liveMaxLatencyDurationCount = 6;
        maxBufferLength = 40;
      } else if (bufferMode === 'low-latency') {
        liveSyncDurationCount = 1.5;
        liveMaxLatencyDurationCount = 4;
        maxBufferLength = 20;
      }

      const hls = new Hls({
        enableWorker: true,
        progressive: true, // Progressively demuxes TS chunks as packets arrive over network for zero stall
        lowLatencyMode: false,
        backBufferLength: 20,
        maxBufferLength,
        maxMaxBufferLength: 60,
        maxBufferSize: 60 * 1024 * 1024,
        maxBufferHole: 1.0, // Glides over segment timestamp gaps and commercial boundaries
        highBufferWatchdogPeriod: 1, // Rapid 1s stall detector to unfreeze any stalled frames immediately
        nudgeOffset: 0.2,
        nudgeMaxRetry: 10,
        maxFragLookUpTolerance: 0.4,
        liveSyncDurationCount,
        liveMaxLatencyDurationCount,
        liveDurationInfinity: true,
        manifestLoadingTimeOut: 15000,
        manifestLoadingMaxRetry: 6,
        manifestLoadingRetryDelay: 500,
        levelLoadingTimeOut: 15000,
        levelLoadingMaxRetry: 6,
        fragLoadingTimeOut: 20000,
        fragLoadingMaxRetry: 6,
        fragLoadingRetryDelay: 500,
        startFragPrefetch: true
      });

      hlsRef.current = hls;
      hls.loadSource(streamUrl);
      hls.attachMedia(video);
      addPlayerLog(`Attaching stream source: ${streamUrl.substring(0, 48)}...`);

      hls.on(Hls.Events.MANIFEST_PARSED, () => {
        addPlayerLog(`HLS manifest parsed for "${channel?.name || 'media'}"`);
        if (!isCleanedUp) {
          video.play().then(() => {
            setIsPlaying(true);
            setIsBuffering(false);
            addPlayerLog('Playback started');
          }).catch(() => setIsPlaying(false));
        }
      });

      hls.on(Hls.Events.LEVEL_LOADED, (_, data) => {
        if (data.details.live) {
          setDuration(0);
        } else if (data.details.totalduration) {
          setDuration(data.details.totalduration);
        }
      });

      hls.on(Hls.Events.FRAG_BUFFERED, () => {
        if (!isCleanedUp) {
          setIsBuffering(false);
        }
      });

      hls.on(Hls.Events.SUBTITLE_TRACKS_UPDATED, (_, data) => {
        if (!isCleanedUp && data.subtitleTracks) {
          const mapped: SubtitleTrack[] = data.subtitleTracks.map((t, idx) => ({
            id: idx,
            lang: t.lang || t.name || `track-${idx}`,
            label: t.name || t.lang || `Track ${idx + 1}`
          }));
          setSubtitleTracks(mapped);
        }
      });

      hls.on(Hls.Events.SUBTITLE_TRACK_SWITCH, (_, data) => {
        setSelectedSubtitleTrack(data.id);
      });

      let mediaRecoveryCount = 0;
      hls.on(Hls.Events.ERROR, (_, data) => {
        if (isCleanedUp) return;

        if (data.details === Hls.ErrorDetails.BUFFER_STALLED_ERROR) {
          if (video && video.paused) {
            video.play().catch(() => {});
          } else {
            hls.recoverMediaError();
          }
          return;
        }

        if (data.details === Hls.ErrorDetails.BUFFER_SEEK_OVER_HOLE) {
          return;
        }

        if (!data.fatal) return;

        switch (data.type) {
          case Hls.ErrorTypes.NETWORK_ERROR:
            hls.startLoad();
            break;
          case Hls.ErrorTypes.MEDIA_ERROR:
            mediaRecoveryCount++;
            if (mediaRecoveryCount === 1) {
              hls.recoverMediaError();
            } else if (mediaRecoveryCount === 2) {
              hls.swapAudioCodec();
              hls.recoverMediaError();
            } else {
              setPlayerError('Stream audio/video format not supported by browser.');
              hls.destroy();
            }
            break;
          default:
            setPlayerError('Live stream disconnected.');
            hls.destroy();
            break;
        }
      });
    };

    const cleanUrl = streamUrl.split('?')[0].toLowerCase();
    const isDirectVideo =
      cleanUrl.endsWith('.mp4') ||
      cleanUrl.endsWith('.mkv') ||
      cleanUrl.endsWith('.webm') ||
      cleanUrl.endsWith('.avi') ||
      cleanUrl.endsWith('.mov');

    if (isDirectVideo) {
      video.src = streamUrl;
      video.load();
      video.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));

      const onLoadedMetadata = () => {
        if (!isCleanedUp) {
          if (video.duration && !isNaN(video.duration) && video.duration !== Infinity) {
            setDuration(video.duration);
          }
          video.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
        }
      };

      video.addEventListener('loadedmetadata', onLoadedMetadata);
      return () => {
        isCleanedUp = true;
        video.removeEventListener('loadedmetadata', onLoadedMetadata);
        video.removeAttribute('src');
        video.load();
      };
    }

    const userEngine = localStorage.getItem('stbx_player_engine') || 'auto';
    const canNative = video.canPlayType('application/vnd.apple.mpegurl') !== '';
    const isAppleWebKit = canNative && isApplePlatform();

    // When configured to 'native' or in 'auto' on Apple WebKit (Safari, macOS, Tauri):
    // Apple AVPlayer handles 1080i interlaced broadcasts (like CP24 MBAFF) with VideoToolbox hardware deinterlacing.
    // VOD media (Movies & TV Series) runs on Hls.js for progressive demuxing, scrubbing, & subtitle tracks.
    const preferNative = userEngine === 'native' || (userEngine === 'auto' && isAppleWebKit && !isMovie && !isSeries);

    if (preferNative && canNative) {
      video.src = streamUrl;
      video.load();
      video.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));

      const onLoadedMetadata = () => {
        if (!isCleanedUp) {
          syncNativeTextTracks();
          if (video.duration && !isNaN(video.duration) && video.duration !== Infinity) {
            setDuration(video.duration);
          }
          video.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));
        }
      };

      const syncNativeTextTracks = () => {
        if (isCleanedUp || !video.textTracks) return;
        const mapped: SubtitleTrack[] = [];
        for (let i = 0; i < video.textTracks.length; i++) {
          const t = video.textTracks[i];
          if (t.kind === 'subtitles' || t.kind === 'captions') {
            mapped.push({
              id: i,
              lang: t.language || `track-${i}`,
              label: t.label || t.language || `Subtitle ${i + 1}`
            });
            if (t.mode === 'showing') {
              setSelectedSubtitleTrack(i);
            }
          }
        }
        if (mapped.length > 0) {
          setSubtitleTracks(mapped);
        }
      };

      const onError = () => {
        if (!isCleanedUp) {
          console.warn('Native HLS error on Apple WebKit, falling back to Hls.js engine');
          video.removeEventListener('loadedmetadata', onLoadedMetadata);
          video.removeEventListener('error', onError);
          video.textTracks?.removeEventListener?.('addtrack', syncNativeTextTracks);
          video.textTracks?.removeEventListener?.('change', syncNativeTextTracks);
          video.removeAttribute('src');
          video.load();
          initHlsEngine();
        }
      };

      video.addEventListener('loadedmetadata', onLoadedMetadata);
      video.addEventListener('error', onError);
      video.textTracks?.addEventListener?.('addtrack', syncNativeTextTracks);
      video.textTracks?.addEventListener?.('change', syncNativeTextTracks);

      return () => {
        isCleanedUp = true;
        video.removeEventListener('loadedmetadata', onLoadedMetadata);
        video.removeEventListener('error', onError);
        video.textTracks?.removeEventListener?.('addtrack', syncNativeTextTracks);
        video.textTracks?.removeEventListener?.('change', syncNativeTextTracks);
        video.removeAttribute('src');
        video.load();
        if (hlsRef.current) {
          hlsRef.current.destroy();
          hlsRef.current = null;
        }
      };
    } else if (Hls.isSupported()) {
      initHlsEngine();
      return () => {
        isCleanedUp = true;
        if (hlsRef.current) {
          hlsRef.current.destroy();
          hlsRef.current = null;
        }
      };
    } else if (canNative) {
      // Fallback for environments without MSE (iOS Safari)
      video.src = streamUrl;
      video.load();
      video.play().then(() => setIsPlaying(true)).catch(() => setIsPlaying(false));

      return () => {
        isCleanedUp = true;
        video.removeAttribute('src');
        video.load();
      };
    } else {
      setPlayerError('Your browser does not support HLS video streaming.');
    }
  }, [streamUrl]);

  // Video time updates
  const handleTimeUpdate = () => {
    const v = videoRef.current;
    if (!v) return;

    if (!isSeeking) {
      setCurrentTime(v.currentTime);
      if (isMovie && v.duration && !isNaN(v.duration) && v.duration !== Infinity) {
        setDuration(v.duration);
      }
    }

    if (!isMovie) {
      let liveEdge = 0;
      if (v.seekable && v.seekable.length > 0) {
        liveEdge = v.seekable.end(v.seekable.length - 1);
      } else if (v.buffered && v.buffered.length > 0) {
        liveEdge = v.buffered.end(v.buffered.length - 1);
      }
      if (liveEdge > 0) {
        const lag = Math.max(0, Math.round(liveEdge - v.currentTime));
        setLiveLagSec(prev => (prev === lag ? prev : lag));
      }
    }
  };

  const jumpToLive = (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    const v = videoRef.current;
    if (!v || !streamUrl) return;

    const canNative = v.canPlayType('application/vnd.apple.mpegurl') !== '';
    const isAppleWebKit = canNative && isApplePlatform();

    if (isAppleWebKit) {
      // Re-attaching src forces Apple AVPlayer / WebKit to re-fetch and tune directly to the broadcast live edge
      v.src = streamUrl;
      v.load();
      v.play().then(() => setIsPlaying(true)).catch(() => {});
    } else if (hlsRef.current) {
      hlsRef.current.startLoad(-1);
      if (hlsRef.current.liveSyncPosition) {
        v.currentTime = hlsRef.current.liveSyncPosition;
      }
      v.play().then(() => setIsPlaying(true)).catch(() => {});
    } else {
      let target = 0;
      if (v.seekable && v.seekable.length > 0) {
        target = v.seekable.end(v.seekable.length - 1) - 0.5;
      } else if (v.buffered && v.buffered.length > 0) {
        target = v.buffered.end(v.buffered.length - 1) - 0.5;
      }
      if (target > 0) {
        v.currentTime = Math.max(0, target);
      }
      v.play().then(() => setIsPlaying(true)).catch(() => {});
    }

    pausedAtWallTimeRef.current = null;
    setLiveLagSec(0);
    resetControlsTimeout();
  };

  const handleSeek = (newTime: number) => {
    setCurrentTime(newTime);
    if (videoRef.current) {
      videoRef.current.currentTime = newTime;
    }
  };

  const handleSkip = (seconds: number) => {
    if (videoRef.current) {
      const next = Math.max(0, Math.min(duration || Infinity, videoRef.current.currentTime + seconds));
      videoRef.current.currentTime = next;
      setCurrentTime(next);
      resetControlsTimeout();
    }
  };

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
      pausedAtWallTimeRef.current = Date.now();
    } else {
      videoRef.current.play().then(() => setIsPlaying(true)).catch(() => {});
      setIsPlaying(true);
      pausedAtWallTimeRef.current = null;
    }
    resetControlsTimeout();
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    const nextMuted = !isMuted;
    videoRef.current.muted = nextMuted;
    setIsMuted(nextMuted);
    resetControlsTimeout();
  };

  const handleVolumeChange = (newVol: number) => {
    if (!videoRef.current) return;
    videoRef.current.volume = newVol;
    setVolume(newVol);
    setIsMuted(newVol === 0);
    resetControlsTimeout();
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen().then(() => setIsFullscreen(false)).catch(() => {});
    }
    resetControlsTimeout();
  };

  const cycleAspectRatio = () => {
    const ratios: AspectRatio[] = ['16:9', '4:3', 'fill', 'cover'];
    const nextIndex = (ratios.indexOf(aspectRatio) + 1) % ratios.length;
    setAspectRatio(ratios[nextIndex]);
    resetControlsTimeout();
  };

  // Active Cue Tracking for Custom Styled Subtitle Rendering
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;

    const checkCues = () => {
      if (selectedSubtitleTrack === -1) {
        setActiveCueText('');
        return;
      }

      const offset = subtitleStyle.syncOffsetSec || 0;

      // 1. High-priority check: Direct in-memory parsed cues (immune to browser <track> DOM bugs)
      const inMemory = inMemoryCuesRef.current.get(selectedSubtitleTrack);
      if (inMemory && inMemory.length > 0) {
        const matched = getActiveCueText(inMemory, v.currentTime, offset);
        setActiveCueText((prev) => (prev === matched ? prev : matched));
        return;
      }

      // 2. Fallback check: HTML5 TextTracks (native / HLS embedded)
      const tracks = v.textTracks;
      if (!tracks || selectedSubtitleTrack >= tracks.length) {
        return;
      }

      const track = tracks[selectedSubtitleTrack];
      if (!track) return;

      const targetTime = v.currentTime + offset;

      if (track.cues && track.cues.length > 0) {
        let matched = '';
        for (let i = 0; i < track.cues.length; i++) {
          const cue = track.cues[i] as VTTCue;
          if (targetTime >= cue.startTime && targetTime <= cue.endTime) {
            matched = cue.text;
            break;
          }
        }
        setActiveCueText((prev) => (prev === matched ? prev : matched));
      } else if (track.activeCues && track.activeCues.length > 0) {
        const cue = track.activeCues[0] as VTTCue;
        const text = cue?.text || '';
        setActiveCueText((prev) => (prev === text ? prev : text));
      } else {
        setActiveCueText((prev) => (prev === '' ? prev : ''));
      }
    };

    v.addEventListener('timeupdate', checkCues);
    const cueInterval = setInterval(checkCues, 100);

    return () => {
      v.removeEventListener('timeupdate', checkCues);
      clearInterval(cueInterval);
    };
  }, [selectedSubtitleTrack, subtitleStyle.syncOffsetSec]);

  const handleSelectSubtitleTrack = (trackId: number) => {
    setSelectedSubtitleTrack(trackId);
    const v = videoRef.current;
    if (!v) return;

    if (trackId !== -1) {
      const track = subtitleTracks.find(t => t.id === trackId);
      if (track && !inMemoryCuesRef.current.has(trackId)) {
        if (track.vttContent) {
          const parsed = parseSubtitleCues(track.vttContent);
          inMemoryCuesRef.current.set(trackId, parsed);
        } else if (track.fileUrl) {
          StalkerApi.downloadOnlineSubtitle(track.fileUrl)
            .then(vtt => {
              if (vtt) {
                track.vttContent = vtt;
                inMemoryCuesRef.current.set(trackId, parseSubtitleCues(vtt));
              }
            })
            .catch(() => {});
        }
      }
    }

    if (hlsRef.current) {
      hlsRef.current.subtitleTrack = trackId;
    }
    if (v.textTracks) {
      for (let i = 0; i < v.textTracks.length; i++) {
        // Use 'hidden' mode so browser does not display default unstyled subtitles, but keeps cues parsed and accessible
        v.textTracks[i].mode = (i === trackId) ? 'hidden' : 'disabled';
      }
    }
    setShowSubtitleMenu(false);
    resetControlsTimeout();
  };

  // Automatically search and prepare online subtitles when a movie or series loads
  useEffect(() => {
    if (!channel || (!isMovie && !isSeries)) return;

    let isCancelled = false;
    const cleanTitle = (channel.name || '')
      .replace(/\s*\(\d{4}\)/g, '')
      .replace(/\s*\((Tamil|Telugu|Hindi|Malayalam|Kannada|Spanish|French|German|English)\)/gi, '')
      .replace(/\b(4K|UHD|FHD|HD|1080p|720p|HEVC)\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();

    if (!cleanTitle) return;

    StalkerApi.searchOnlineSubtitles(cleanTitle, undefined, undefined, ['en', 'es', 'fr', 'de'])
      .then(results => {
        if (isCancelled || !Array.isArray(results) || results.length === 0) return;

        const newAutoTracks: SubtitleTrack[] = [];
        const seenLanguages = new Set<string>();

        for (const sub of results) {
          const lang = sub.langCode || 'en';
          if (!seenLanguages.has(lang)) {
            seenLanguages.add(lang);
            const trackId = 1000 + newAutoTracks.length;

            if (sub.vttContent) {
              const parsed = parseSubtitleCues(sub.vttContent);
              inMemoryCuesRef.current.set(trackId, parsed);
            }

            newAutoTracks.push({
              id: trackId,
              lang: sub.langCode || 'en',
              label: `${sub.lang || 'English'} [CC] (OpenSubtitles)`,
              fileUrl: sub.downloadUrl,
              vttContent: sub.vttContent,
              isExternal: true
            });

            if (newAutoTracks.length >= 3) break;
          }
        }

        if (newAutoTracks.length > 0 && !isCancelled) {
          setSubtitleTracks(prev => {
            const preserved = prev.filter(t => t.id < 1000);
            return [...preserved, ...newAutoTracks];
          });
        }
      })
      .catch(err => {
        console.warn('Auto-subtitle background lookup:', err);
      });

    return () => {
      isCancelled = true;
    };
  }, [channel?.id, channel?.name, isMovie, isSeries]);

  // Playback Rate Handler
  const handleSetPlaybackRate = (rate: number) => {
    setPlaybackRate(rate);
    if (videoRef.current) {
      videoRef.current.playbackRate = rate;
    }
    setShowSpeedMenu(false);
    resetControlsTimeout();
  };

  // Sleep Timer Tick Loop
  useEffect(() => {
    if (sleepRemainingSec === null) return;
    if (sleepRemainingSec <= 0) {
      if (videoRef.current) {
        videoRef.current.pause();
      }
      setIsPlaying(false);
      setSleepMinutes(null);
      setSleepRemainingSec(null);
      return;
    }

    const interval = setInterval(() => {
      setSleepRemainingSec(prev => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearInterval(interval);
  }, [sleepRemainingSec]);

  const handleSetSleepTimer = (mins: number | null) => {
    setSleepMinutes(mins);
    if (mins === null) {
      setSleepRemainingSec(null);
    } else if (mins === -1) {
      const remaining = Math.max(10, Math.round(duration - currentTime));
      setSleepRemainingSec(remaining);
    } else {
      setSleepRemainingSec(mins * 60);
    }
    setShowSleepMenu(false);
    resetControlsTimeout();
  };

  // Watch Progress: Check for existing position on media load
  useEffect(() => {
    if (!channel?.id || (!isMovie && !isSeries)) {
      setResumePrompt(null);
      setAutoPlayCountdown(null);
      setAutoPlayDismissed(false);
      return;
    }

    const progress = WatchProgressService.getProgress(channel.id);
    if (progress && progress.currentTime > 20 && progress.percentage < 92) {
      setResumePrompt({
        time: progress.currentTime,
        formatted: formatTime(progress.currentTime)
      });
    } else {
      setResumePrompt(null);
    }
    setAutoPlayCountdown(null);
    setAutoPlayDismissed(false);
  }, [channel?.id, isMovie, isSeries]);

  // Periodic Watch Progress Saver (every 4 seconds)
  useEffect(() => {
    if (!channel?.id || (!isMovie && !isSeries) || !isPlaying || duration <= 30) return;

    const interval = setInterval(() => {
      const v = videoRef.current;
      if (v && v.currentTime > 15 && v.duration > 0) {
        WatchProgressService.saveProgress({
          mediaId: channel.id,
          title: channel.name,
          cover: channel.logo,
          currentTime: v.currentTime,
          duration: v.duration,
          mediaType: isSeries ? 'series' : 'movie'
        });
      }
    }, 4000);

    return () => clearInterval(interval);
  }, [channel?.id, channel?.name, channel?.logo, isMovie, isSeries, isPlaying, duration]);

  const handleResumePlayback = () => {
    if (resumePrompt && videoRef.current) {
      videoRef.current.currentTime = resumePrompt.time;
      setCurrentTime(resumePrompt.time);
    }
    setResumePrompt(null);
    resetControlsTimeout();
  };

  const handleDismissResume = () => {
    setResumePrompt(null);
    resetControlsTimeout();
  };

  // Auto-play Next Episode Trigger
  useEffect(() => {
    if (!isSeries || !nextEpisodeTitle || !onPlayNextEpisode || autoPlayDismissed || duration <= 30) {
      return;
    }

    const remaining = duration - currentTime;
    if (remaining <= 25 && remaining > 0) {
      if (autoPlayCountdown === null) {
        setAutoPlayCountdown(Math.min(10, Math.max(1, Math.round(remaining))));
      }
    } else if (remaining > 25) {
      setAutoPlayCountdown(null);
    }
  }, [isSeries, nextEpisodeTitle, onPlayNextEpisode, autoPlayDismissed, duration, currentTime, autoPlayCountdown]);

  // Auto-play Countdown Loop
  useEffect(() => {
    if (autoPlayCountdown === null) return;
    if (autoPlayCountdown <= 0) {
      setAutoPlayCountdown(null);
      onPlayNextEpisode?.();
      return;
    }

    const timer = setTimeout(() => {
      setAutoPlayCountdown(prev => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);

    return () => clearTimeout(timer);
  }, [autoPlayCountdown, onPlayNextEpisode]);

  const handleAddExternalTrack = (track: SubtitleTrack) => {
    const v = videoRef.current;
    const newTrackId = subtitleTracks.length;

    // Cache in-memory cues immediately for instantaneous 0-latency display
    if (track.cues && track.cues.length > 0) {
      inMemoryCuesRef.current.set(newTrackId, track.cues);
    } else if (track.vttContent) {
      const parsed = parseSubtitleCues(track.vttContent);
      inMemoryCuesRef.current.set(newTrackId, parsed);
    } else if (track.fileUrl) {
      fetch(track.fileUrl)
        .then((r) => r.text())
        .then((txt) => {
          const parsed = parseSubtitleCues(txt);
          inMemoryCuesRef.current.set(newTrackId, parsed);
        })
        .catch((err) => console.warn('Failed to pre-parse external subtitle file:', err));
    }

    if (v && track.fileUrl) {
      const trackEl = document.createElement('track');
      trackEl.kind = 'subtitles';
      trackEl.label = track.label;
      trackEl.srclang = track.lang || 'custom';
      trackEl.src = track.fileUrl;
      trackEl.default = true;
      v.appendChild(trackEl);
      if (trackEl.track) {
        trackEl.track.mode = 'hidden';
      }
    }

    const newTrack: SubtitleTrack = {
      id: newTrackId,
      lang: track.lang || 'custom',
      label: track.label,
      fileUrl: track.fileUrl,
      vttContent: track.vttContent,
      cues: track.cues,
      isExternal: true
    };
    setSubtitleTracks(prev => [...prev, newTrack]);
    setSelectedSubtitleTrack(newTrackId);
    setShowSubtitleMenu(false);
  };

  const handleSubtitleStyleChange = (newStyle: SubtitleStyle) => {
    setSubtitleStyle(newStyle);
    try {
      localStorage.setItem('stbx_subtitle_style', JSON.stringify(newStyle));
    } catch {}
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      let content = event.target?.result as string;
      if (!content) return;

      // Convert SRT to WebVTT format if needed
      if (!content.trim().startsWith('WEBVTT')) {
        content = 'WEBVTT\n\n' + content
          .replace(/\r\n|\r/g, '\n')
          .replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, '$1.$2');
      }

      const cues = parseSubtitleCues(content);
      const blob = new Blob([content], { type: 'text/vtt' });
      const url = URL.createObjectURL(blob);
      handleAddExternalTrack({
        id: Date.now(),
        lang: 'custom',
        label: file.name.replace(/\.[^/.]+$/, ''),
        fileUrl: url,
        vttContent: content,
        cues,
        isExternal: true
      });
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const formatTime = (seconds: number) => {
    if (isNaN(seconds) || seconds < 0) return '00:00';
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    if (hrs > 0) {
      return `${hrs}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
    }
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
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

  // Subtitle position calculation: pops smoothly above the control bar whenever controls are visible / hovered
  const getSubtitlePlacementClass = () => {
    if (subtitleStyle.position === 'top') {
      return showControls ? 'top-20 sm:top-24' : 'top-12 sm:top-14';
    }

    const hasScrubber = isMovie && duration > 0;

    if (showControls) {
      // Control bar is visible (user hovering or moving cursor): pop above the control bar boundary!
      if (subtitleStyle.position === 'raised') {
        return hasScrubber ? 'bottom-36 sm:bottom-40' : 'bottom-32 sm:bottom-34';
      }
      return hasScrubber ? 'bottom-28 sm:bottom-32' : 'bottom-24 sm:bottom-26';
    }

    // Controls hidden: resting position comfortably near the bottom
    if (subtitleStyle.position === 'raised') {
      return 'bottom-20 sm:bottom-24';
    }
    return 'bottom-8 sm:bottom-10';
  };

  if (!channel) {
    return (
      <div className="relative w-full aspect-video rounded-3xl bg-[#141215]/80 border border-white/[0.08] flex flex-col items-center justify-center text-center p-8 shadow-xl">
        <div className="w-16 h-16 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center mb-4 text-white/30">
          <Tv className="w-8 h-8" />
        </div>
        <span className="text-base font-semibold text-white">No Channel Selected</span>
        <p className="text-xs text-[#86868b] mt-1 max-w-sm">
          Select a live broadcast or feature film from the library to start streaming.
        </p>
      </div>
    );
  }

  return (
    <div className="relative group">
      {/* Dynamic Ambient Back-Glow (Philips Ambilight simulation) */}
      <div className="absolute -inset-4 bg-gradient-to-r from-[var(--theme-accent)]/25 via-[var(--theme-accent-hover)]/15 to-[var(--theme-accent)]/20 rounded-[36px] blur-3xl opacity-50 pointer-events-none transition-opacity duration-700" />

      {/* Main Video Viewport Container */}
      <div
        ref={containerRef}
        onMouseMove={resetControlsTimeout}
        onMouseEnter={resetControlsTimeout}
        onMouseLeave={handleMouseLeave}
        onClick={togglePlay}
        className="relative w-full aspect-video rounded-3xl bg-black overflow-hidden flex items-center justify-center border border-white/[0.12] shadow-2xl select-none"
      >
        <video
          ref={videoRef}
          onTimeUpdate={handleTimeUpdate}
          onWaiting={() => {
            if (bufferTimerRef.current) clearTimeout(bufferTimerRef.current);
            bufferTimerRef.current = setTimeout(() => {
              setIsBuffering(true);
            }, 450);
          }}
          onPlaying={() => {
            if (bufferTimerRef.current) {
              clearTimeout(bufferTimerRef.current);
              bufferTimerRef.current = null;
            }
            setIsBuffering(false);
            setIsPlaying(true);
            pausedAtWallTimeRef.current = null;
          }}
          onCanPlay={() => {
            if (bufferTimerRef.current) {
              clearTimeout(bufferTimerRef.current);
              bufferTimerRef.current = null;
            }
            setIsBuffering(false);
            if (isPlaying && videoRef.current && videoRef.current.paused) {
              videoRef.current.play().catch(() => {});
            }
          }}
          onPlay={() => {
            setIsPlaying(true);
            pausedAtWallTimeRef.current = null;
          }}
          onPause={() => {
            // Only toggle paused state if not seeking and not in a buffer wait transient
            if (!videoRef.current?.seeking) {
              setIsPlaying(false);
              if (!pausedAtWallTimeRef.current) {
                pausedAtWallTimeRef.current = Date.now();
              }
            }
          }}
          className={`w-full h-full object-contain ${getAspectClass()}`}
          playsInline
          // AirPlay & WebKit wireless attributes (allow = hardware stream handoff to Apple TV; deny = display mirroring without takeover)
          {...({
            'x-webkit-airplay': airPlayHandoff ? 'allow' : 'deny',
            airplay: airPlayHandoff ? 'allow' : 'deny',
            'webkit-playsinline': 'true'
          } as any)}
        />

        {/* Custom Styled Subtitle Overlay */}
        {activeCueText && selectedSubtitleTrack !== -1 && (
          <div
            className={`absolute inset-x-0 flex justify-center pointer-events-none z-25 px-6 transition-all duration-300 ease-out ${getSubtitlePlacementClass()}`}
          >
            <div
              className={`text-center font-medium max-w-3xl leading-snug tracking-wide select-none transition-all duration-300 ${
                subtitleStyle.color === 'yellow'
                  ? 'text-[#facc15]'
                  : subtitleStyle.color === 'cyan'
                  ? 'text-[#22d3ee]'
                  : subtitleStyle.color === 'green'
                  ? 'text-[#4ade80]'
                  : 'text-white'
              } ${
                subtitleStyle.size === 'sm'
                  ? 'text-xs sm:text-sm'
                  : subtitleStyle.size === 'lg'
                  ? 'text-lg sm:text-xl'
                  : subtitleStyle.size === 'xl'
                  ? 'text-xl sm:text-2xl'
                  : 'text-sm sm:text-base'
              } ${
                subtitleStyle.background === 'pill'
                  ? 'bg-black/75 px-4 py-1.5 rounded-full backdrop-blur-md shadow-2xl border border-white/10'
                  : subtitleStyle.background === 'box'
                  ? 'bg-black/90 px-4 py-1.5 rounded-lg shadow-2xl border border-white/10'
                  : 'drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]'
              }`}
              dangerouslySetInnerHTML={{ __html: sanitizeSubtitle(activeCueText) }}
            />
          </div>
        )}

        {/* Dynamic Buffering Indicator */}
        {isBuffering && !isResolving && (
          <div className="absolute inset-0 bg-black/40 backdrop-blur-[2px] flex flex-col items-center justify-center z-25 pointer-events-none transition-opacity duration-300">
            <div className="w-10 h-10 rounded-full border-2 border-white/20 border-t-[var(--theme-accent)] animate-spin mb-2" />
            <span className="text-[11px] font-medium text-white/90 tracking-wide uppercase">Buffering Stream</span>
          </div>
        )}

        {/* Resolving / Loading Spinner */}
        {isResolving && (
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm flex flex-col items-center justify-center z-30">
            <div className="w-10 h-10 rounded-full border-2 border-white/20 border-t-[var(--theme-accent)] animate-spin mb-3" />
            <span className="text-xs font-semibold text-white">
              {isMovie ? 'Resolving Movie Stream' : 'Tuning Live Carrier'}
            </span>
            <span className="text-[11px] text-[#86868b] mt-0.5">Establishing token handshake</span>
          </div>
        )}

        {/* Player Error Banner */}
        {playerError && (
          <div
            onClick={e => e.stopPropagation()}
            className="absolute inset-0 bg-black/85 backdrop-blur-md flex flex-col items-center justify-center text-center p-6 z-30"
          >
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-rose-400 flex items-center justify-center mb-3">
              <Tv className="w-6 h-6" />
            </div>
            <span className="text-sm font-semibold text-white mb-1">Playback Unavailable</span>
            <p className="text-xs text-[#86868b] mb-4 max-w-md">{playerError}</p>
            <button
              onClick={() => {
                if (hlsRef.current && streamUrl) {
                  hlsRef.current.loadSource(streamUrl);
                  hlsRef.current.startLoad();
                  setPlayerError(null);
                }
              }}
              className="flex items-center gap-2 px-4 py-2 rounded-full bg-white text-black text-xs font-semibold hover:bg-white/90 transition-all active:scale-[0.98]"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Retry Stream</span>
            </button>
          </div>
        )}

        {/* Telemetry Stats Overlay */}
        {showStats && (
          <StatsOverlay
            stats={stats}
            onClose={() => setShowStats(false)}
            playerLogs={playerLogs}
          />
        )}

        {/* Ambient Top & Bottom Cinematic Vignette Scrims */}
        <div
          className={`absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-black/80 via-black/25 to-transparent pointer-events-none transition-opacity duration-300 z-10 ${
            showControls ? 'opacity-100' : 'opacity-0'
          }`}
        />
        <div
          className={`absolute inset-x-0 bottom-0 h-32 bg-gradient-to-t from-black/85 via-black/35 to-transparent pointer-events-none transition-opacity duration-300 z-10 ${
            showControls ? 'opacity-100' : 'opacity-0'
          }`}
        />

        {/* Top Floating Glass Bar */}
        <div
          onClick={e => e.stopPropagation()}
          className={`absolute top-4 inset-x-4 sm:inset-x-6 flex items-center justify-between transition-opacity duration-200 z-20 ${
            showControls ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#121114]/80 backdrop-blur-2xl border border-white/[0.10] shadow-lg">
              <span className="text-xs font-semibold text-white truncate max-w-[180px] sm:max-w-xs">
                {channel.name}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {!isMovie && (
              <button
                onClick={onOpenEPG}
                aria-label="Open TV schedule guide"
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#121114]/80 hover:bg-[#121114] backdrop-blur-2xl border border-white/[0.10] text-xs text-white/80 hover:text-white transition-all shadow-lg active:scale-95"
              >
                <Calendar className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                <span className="hidden sm:inline">Schedule</span>
              </button>
            )}

            <button
              onClick={() => setShowStats(!showStats)}
              aria-label="Toggle stream telemetry overlay"
              className={`p-2 rounded-xl backdrop-blur-2xl border transition-all shadow-lg active:scale-95 ${
                showStats
                  ? 'bg-[var(--theme-accent)] text-white border-[var(--theme-accent)]'
                  : 'bg-[#121114]/80 text-white/70 hover:text-white border-white/[0.10]'
              }`}
              title="Stream Telemetry"
            >
              <Activity className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* AirPlay / Cast Notice Pill */}
        {castNotice && (
          <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-30 px-4 py-2 rounded-2xl bg-[#121114]/90 backdrop-blur-2xl border border-white/15 text-white text-xs font-medium shadow-2xl flex items-center gap-2.5 pointer-events-none animate-in fade-in slide-in-from-bottom-2">
            <Airplay className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{castNotice}</span>
          </div>
        )}

        {/* Resume Playback Prompt Pill */}
        {resumePrompt && (
          <div
            onClick={e => e.stopPropagation()}
            className="absolute top-16 left-1/2 -translate-x-1/2 z-35 flex items-center gap-3 px-4 py-2 rounded-2xl bg-[#121114]/90 backdrop-blur-2xl border border-white/15 text-white shadow-2xl animate-in fade-in slide-in-from-top-3"
          >
            <div className="flex items-center gap-2">
              <RotateCcw className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
              <span className="text-xs font-medium">
                Resume from <strong className="font-mono text-white">{resumePrompt.formatted}</strong>?
              </span>
            </div>
            <div className="flex items-center gap-1.5 ml-2">
              <button
                onClick={handleResumePlayback}
                className="px-3 py-1 rounded-xl bg-white text-black text-xs font-semibold hover:bg-white/90 active:scale-95 transition-all shadow-sm cursor-pointer"
              >
                Resume
              </button>
              <button
                onClick={handleDismissResume}
                className="p-1 rounded-lg text-white/50 hover:text-white hover:bg-white/[0.08] active:scale-95 transition-all cursor-pointer"
                title="Dismiss"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Auto-Play Next Episode Floating Card */}
        {autoPlayCountdown !== null && autoPlayCountdown > 0 && nextEpisodeTitle && (
          <div
            onClick={e => e.stopPropagation()}
            className="absolute bottom-24 right-6 z-35 p-4 rounded-2xl bg-[#121114]/95 backdrop-blur-2xl border border-white/15 text-white shadow-2xl max-w-xs animate-in fade-in slide-in-from-bottom-4"
          >
            <div className="flex items-center justify-between gap-3 mb-2">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--theme-accent)]">
                Up Next in {autoPlayCountdown}s
              </span>
              <button
                onClick={() => {
                  setAutoPlayCountdown(null);
                  setAutoPlayDismissed(true);
                }}
                className="text-white/40 hover:text-white transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <p className="text-xs font-medium text-white/90 truncate mb-3">{nextEpisodeTitle}</p>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setAutoPlayCountdown(null);
                  onPlayNextEpisode?.();
                }}
                className="flex-1 py-1.5 px-3 rounded-xl bg-white text-black text-xs font-semibold hover:bg-white/90 active:scale-95 transition-all text-center flex items-center justify-center gap-1.5 shadow-sm cursor-pointer"
              >
                <Play className="w-3 h-3 fill-current" />
                <span>Play Now</span>
              </button>
              <button
                onClick={() => {
                  setAutoPlayCountdown(null);
                  setAutoPlayDismissed(true);
                }}
                className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white/70 hover:text-white transition-all cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Bottom Floating Apple Media Bar */}
        <div
          onClick={e => e.stopPropagation()}
          className={`absolute bottom-3 inset-x-3 sm:bottom-4 sm:inset-x-6 max-w-3xl mx-auto flex flex-col gap-2 p-2 sm:px-4 sm:py-2.5 rounded-2xl bg-[#121114]/85 backdrop-blur-3xl border border-white/[0.10] shadow-[0_24px_48px_rgba(0,0,0,0.8),inset_0_1px_0_rgba(255,255,255,0.12)] transition-opacity duration-200 z-20 ${
            showControls ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          {/* Movie / VOD Scrubber */}
          {isMovie && duration > 0 && (
            <div className="flex items-center gap-3 w-full px-1">
              <span className="text-[10px] font-mono font-medium text-white/60 tabular-nums select-none min-w-[36px]">
                {formatTime(currentTime)}
              </span>

              <div className="flex-1 relative flex items-center group/scrub py-1 -my-1">
                <input
                  type="range"
                  min="0"
                  max={duration || 100}
                  step="1"
                  value={currentTime}
                  aria-label="Seek timeline position"
                  aria-valuemin={0}
                  aria-valuemax={duration || 100}
                  aria-valuenow={currentTime}
                  aria-valuetext={formatTime(currentTime)}
                  onMouseDown={() => setIsSeeking(true)}
                  onTouchStart={() => setIsSeeking(true)}
                  onChange={e => handleSeek(parseFloat(e.target.value))}
                  onMouseUp={() => setIsSeeking(false)}
                  onTouchEnd={() => setIsSeeking(false)}
                  className="w-full accent-[var(--theme-accent)] cursor-pointer"
                />
              </div>

              <span className="text-[10px] font-mono font-medium text-white/40 tabular-nums select-none min-w-[36px] text-right">
                {formatTime(duration)}
              </span>
            </div>
          )}

          {/* Action Row: Left Transport & Volume | Right Live & Format Controls */}
          <div className="flex items-center justify-between w-full">
            {/* Left Transport Cluster */}
            <div className="flex items-center gap-1 sm:gap-1.5">
              <button
                onClick={onPrevChannel}
                aria-label={isSeries ? "Previous episode" : "Previous channel"}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-white/70 hover:text-white hover:bg-white/[0.08] active:scale-95 transition-all flex items-center justify-center touch-manipulation"
                title={isSeries ? "Previous Episode" : "Previous Channel"}
              >
                <SkipBack className="w-3.5 h-3.5" />
              </button>

              {isMovie && duration > 0 && (
                <button
                  onClick={() => handleSkip(-10)}
                  aria-label="Rewind 10 seconds"
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-white/70 hover:text-white hover:bg-white/[0.08] active:scale-95 transition-all flex items-center justify-center touch-manipulation"
                  title="Rewind 10s"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              )}

              {/* Central Play/Pause Disc */}
              <button
                onClick={togglePlay}
                aria-label={isPlaying ? "Pause playback" : "Start playback"}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white text-black flex items-center justify-center shadow-md hover:bg-white/90 active:scale-90 transition-all touch-manipulation"
                title={isPlaying ? "Pause (Space)" : "Play (Space)"}
              >
                {isPlaying ? (
                  <Pause className="w-3.5 h-3.5 fill-current" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                )}
              </button>

              {isMovie && duration > 0 && (
                <button
                  onClick={() => handleSkip(10)}
                  aria-label="Skip forward 10 seconds"
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-white/70 hover:text-white hover:bg-white/[0.08] active:scale-95 transition-all flex items-center justify-center touch-manipulation"
                  title="Forward 10s"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                onClick={onNextChannel}
                aria-label={isSeries ? "Next episode" : "Next channel"}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-white/70 hover:text-white hover:bg-white/[0.08] active:scale-95 transition-all flex items-center justify-center touch-manipulation"
                title={isSeries ? "Next Episode" : "Next Channel"}
              >
                <SkipForward className="w-3.5 h-3.5" />
              </button>

              {/* Channel Recall Button */}
              {!isMovie && hasPreviousChannel && onRecallChannel && (
                <button
                  onClick={onRecallChannel}
                  aria-label="Recall previous channel (Tab)"
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-white/70 hover:text-white hover:bg-white/[0.08] active:scale-95 transition-all flex items-center justify-center touch-manipulation"
                  title="Recall Previous Channel (Tab)"
                >
                  <RotateCcw className="w-3.5 h-3.5 text-cyan-400" />
                </button>
              )}

              <div className="h-4 w-px bg-white/[0.10] mx-0.5 sm:mx-1" />

              {/* Volume Slider */}
              <div className="flex items-center gap-1.5">
                <button
                  onClick={toggleMute}
                  aria-label={isMuted || volume === 0 ? "Unmute audio" : "Mute audio"}
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-white/70 hover:text-white hover:bg-white/[0.08] active:scale-95 transition-all flex items-center justify-center touch-manipulation"
                >
                  {isMuted || volume === 0 ? (
                    <VolumeX className="w-3.5 h-3.5 text-rose-400" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                </button>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={isMuted ? 0 : volume}
                  aria-label="Volume level"
                  aria-valuemin={0}
                  aria-valuemax={1}
                  aria-valuenow={isMuted ? 0 : volume}
                  onChange={e => handleVolumeChange(parseFloat(e.target.value))}
                  className="w-14 sm:w-20 accent-[var(--theme-accent)] touch-none"
                />
              </div>
            </div>

            {/* Right-Aligned Cluster: Live/Jump to Live Button + Secondary Format Tools */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              {/* Right-Aligned Live / Jump To Live Button */}
              {!isMovie && (
                <div>
                  {(!isPlaying && !isBuffering) || liveLagSec > 15 ? (
                    <button
                      onClick={jumpToLive}
                      aria-label="Catch up to live broadcast"
                      className="flex items-center gap-1.5 px-3 py-1 rounded-xl bg-[var(--theme-accent)] hover:bg-[var(--theme-accent-hover)] text-white text-[11px] font-semibold border border-white/20 shadow-md active:scale-95 transition-all cursor-pointer group/jump"
                      title="Catch up to live broadcast"
                    >
                      <Radio className="w-3 h-3 text-white animate-pulse" />
                      <span>Jump to Live</span>
                      {liveLagSec > 15 && (
                        <span className="text-[10px] text-white/80 font-mono tabular-nums">
                          (-{formatTime(liveLagSec)})
                        </span>
                      )}
                    </button>
                  ) : (
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/[0.06] border border-white/[0.08] select-none text-[11px] font-medium text-white/80">
                      <span className="w-1.5 h-1.5 rounded-full bg-rose-500 animate-pulse" />
                      <span className="font-semibold text-[10px] tracking-wider uppercase text-white/70">Live</span>
                    </div>
                  )}
                </div>
              )}

              <div className="h-4 w-px bg-white/[0.10] mx-0.5" />

              {/* Display Controls */}
              <button
                onClick={cycleAspectRatio}
                aria-label={`Cycle aspect ratio. Current: ${aspectRatio}`}
                className="px-2 py-1 text-[11px] font-mono font-medium bg-white/[0.06] hover:bg-white/[0.12] text-white/70 hover:text-white rounded-lg transition-colors uppercase cursor-pointer"
                title="Aspect Ratio"
              >
                {aspectRatio}
              </button>

              {/* Playback Speed Selector (VOD / Movies / Series) */}
              {isMovie && (
                <div className="relative">
                  <button
                    onClick={e => {
                      e.stopPropagation();
                      setShowSpeedMenu(prev => !prev);
                      setShowSleepMenu(false);
                      setShowSubtitleMenu(false);
                    }}
                    aria-label={`Playback speed. Current: ${playbackRate}x`}
                    className={`px-2 py-1 text-[11px] font-mono font-medium rounded-lg transition-colors cursor-pointer ${
                      playbackRate !== 1
                        ? 'bg-[var(--theme-accent)]/20 text-[var(--theme-accent)] border border-[var(--theme-accent)]/30'
                        : 'bg-white/[0.06] hover:bg-white/[0.12] text-white/70 hover:text-white'
                    }`}
                    title="Playback Speed"
                  >
                    {playbackRate}x
                  </button>

                  {showSpeedMenu && (
                    <div
                      onClick={e => e.stopPropagation()}
                      className="absolute bottom-11 right-0 w-32 py-1.5 rounded-2xl bg-[#121114]/95 backdrop-blur-2xl border border-white/[0.12] shadow-2xl z-30 animate-in fade-in slide-in-from-bottom-2"
                    >
                      <div className="px-3 py-1 text-[10px] font-semibold text-white/40 uppercase tracking-wider border-b border-white/[0.06] mb-1">
                        Speed
                      </div>
                      {[0.75, 1, 1.25, 1.5, 2].map(rate => (
                        <button
                          key={rate}
                          onClick={() => handleSetPlaybackRate(rate)}
                          className={`w-full flex items-center justify-between px-3 py-1.5 text-xs text-left transition-colors cursor-pointer ${
                            playbackRate === rate
                              ? 'text-[var(--theme-accent)] font-semibold bg-white/[0.06]'
                              : 'text-white/70 hover:text-white hover:bg-white/[0.04]'
                          }`}
                        >
                          <span>{rate === 1 ? 'Normal (1x)' : `${rate}x`}</span>
                          {playbackRate === rate && <Check className="w-3.5 h-3.5" />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Closed Captions & Subtitles */}
              <div className="relative">
                <button
                  onClick={e => {
                    e.stopPropagation();
                    setShowSubtitleMenu(prev => !prev);
                  }}
                  aria-label="Closed captions and subtitles"
                  className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl transition-all flex items-center justify-center active:scale-95 touch-manipulation ${
                    selectedSubtitleTrack !== -1
                      ? 'text-[var(--theme-accent)] bg-[var(--theme-accent)]/20 border border-[var(--theme-accent)]/30 shadow-sm'
                      : 'text-white/70 hover:text-white hover:bg-white/[0.08]'
                  }`}
                  title={
                    selectedSubtitleTrack !== -1
                      ? `Subtitles Active: ${subtitleTracks[selectedSubtitleTrack]?.label || 'On'}`
                      : 'Subtitles & Closed Captions'
                  }
                >
                  <Subtitles className="w-3.5 h-3.5" />
                </button>

                {showSubtitleMenu && (
                  <div
                    onClick={e => e.stopPropagation()}
                    className="absolute bottom-11 right-0 w-48 py-1.5 rounded-2xl bg-[#121114]/95 backdrop-blur-2xl border border-white/[0.12] shadow-2xl z-30 animate-in fade-in slide-in-from-bottom-2"
                  >
                    <div className="px-3 py-1 text-[10px] font-semibold text-white/40 uppercase tracking-wider border-b border-white/[0.06] mb-1">
                      Subtitles
                    </div>
                    <button
                      onClick={() => handleSelectSubtitleTrack(-1)}
                      className={`w-full flex items-center justify-between px-3 py-1.5 text-xs text-left transition-colors cursor-pointer ${
                        selectedSubtitleTrack === -1
                          ? 'text-[var(--theme-accent)] font-semibold bg-white/[0.06]'
                          : 'text-white/70 hover:text-white hover:bg-white/[0.04]'
                      }`}
                    >
                      <span>Off</span>
                      {selectedSubtitleTrack === -1 && <Check className="w-3.5 h-3.5" />}
                    </button>
                    {subtitleTracks.map(track => (
                      <button
                        key={track.id}
                        onClick={() => handleSelectSubtitleTrack(track.id)}
                        className={`w-full flex items-center justify-between px-3 py-1.5 text-xs text-left transition-colors cursor-pointer ${
                          selectedSubtitleTrack === track.id
                            ? 'text-[var(--theme-accent)] font-semibold bg-white/[0.06]'
                            : 'text-white/70 hover:text-white hover:bg-white/[0.04]'
                        }`}
                      >
                        <span className="truncate">{track.label}</span>
                        {selectedSubtitleTrack === track.id && <Check className="w-3.5 h-3.5 shrink-0" />}
                      </button>
                    ))}
                    {subtitleTracks.length === 0 && (
                      <div className="px-3 py-1.5 text-[11px] text-white/40 italic">
                        No stream subtitle tracks
                      </div>
                    )}

                    {/* Custom Subtitle Options */}
                    <div className="pt-1 mt-1 border-t border-white/[0.06] space-y-0.5">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowSubtitleMenu(false);
                          setSubtitleModalTab('style');
                          setIsSubtitleModalOpen(true);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-left text-white/80 hover:text-white hover:bg-white/[0.06] rounded-lg transition-colors cursor-pointer"
                      >
                        <Sliders className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                        <span>Subtitle Settings & Sync…</span>
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setShowSubtitleMenu(false);
                          setSubtitleModalTab('search');
                          setIsSubtitleModalOpen(true);
                        }}
                        className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-left text-white/80 hover:text-white hover:bg-white/[0.06] rounded-lg transition-colors cursor-pointer"
                      >
                        <Globe className="w-3.5 h-3.5 text-cyan-400" />
                        <span>Search Online Subtitles…</span>
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          fileInputRef.current?.click();
                        }}
                        className="w-full flex items-center gap-2 px-3 py-1.5 text-xs text-left text-white/70 hover:text-white hover:bg-white/[0.06] rounded-lg transition-colors cursor-pointer"
                      >
                        <Upload className="w-3.5 h-3.5 text-white/50" />
                        <span>Load Subtitle File…</span>
                      </button>
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept=".vtt,.srt"
                        onChange={handleFileUpload}
                        className="hidden"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Sleep Timer */}
              <div className="relative">
                <button
                  onClick={e => {
                    e.stopPropagation();
                    setShowSleepMenu(prev => !prev);
                    setShowSpeedMenu(false);
                    setShowSubtitleMenu(false);
                  }}
                  aria-label="Sleep timer"
                  className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl transition-all flex items-center justify-center active:scale-95 touch-manipulation relative cursor-pointer ${
                    sleepMinutes !== null
                      ? 'text-indigo-400 bg-indigo-500/20 border border-indigo-500/30 shadow-sm'
                      : 'text-white/70 hover:text-white hover:bg-white/[0.08]'
                  }`}
                  title={
                    sleepMinutes !== null
                      ? `Sleep Timer: ${sleepMinutes === -1 ? 'End of Media' : `${Math.ceil((sleepRemainingSec || 0) / 60)}m left`}`
                      : 'Sleep Timer'
                  }
                >
                  <Moon className="w-3.5 h-3.5" />
                  {sleepRemainingSec !== null && sleepRemainingSec > 0 && (
                    <span className="absolute -top-1 -right-1 text-[9px] font-mono font-bold bg-indigo-500 text-white rounded-full px-1 py-0.2 leading-tight">
                      {Math.ceil(sleepRemainingSec / 60)}
                    </span>
                  )}
                </button>

                {showSleepMenu && (
                  <div
                    onClick={e => e.stopPropagation()}
                    className="absolute bottom-11 right-0 w-44 py-1.5 rounded-2xl bg-[#121114]/95 backdrop-blur-2xl border border-white/[0.12] shadow-2xl z-30 animate-in fade-in slide-in-from-bottom-2"
                  >
                    <div className="px-3 py-1 text-[10px] font-semibold text-white/40 uppercase tracking-wider border-b border-white/[0.06] mb-1">
                      Sleep Timer
                    </div>
                    <button
                      onClick={() => handleSetSleepTimer(null)}
                      className={`w-full flex items-center justify-between px-3 py-1.5 text-xs text-left transition-colors cursor-pointer ${
                        sleepMinutes === null
                          ? 'text-[var(--theme-accent)] font-semibold bg-white/[0.06]'
                          : 'text-white/70 hover:text-white hover:bg-white/[0.04]'
                      }`}
                    >
                      <span>Off</span>
                      {sleepMinutes === null && <Check className="w-3.5 h-3.5" />}
                    </button>
                    {[15, 30, 45, 60].map(mins => (
                      <button
                        key={mins}
                        onClick={() => handleSetSleepTimer(mins)}
                        className={`w-full flex items-center justify-between px-3 py-1.5 text-xs text-left transition-colors cursor-pointer ${
                          sleepMinutes === mins
                            ? 'text-[var(--theme-accent)] font-semibold bg-white/[0.06]'
                            : 'text-white/70 hover:text-white hover:bg-white/[0.04]'
                        }`}
                      >
                        <span>{mins} minutes</span>
                        {sleepMinutes === mins && <Check className="w-3.5 h-3.5" />}
                      </button>
                    ))}
                    {isMovie && duration > 0 && (
                      <button
                        onClick={() => handleSetSleepTimer(-1)}
                        className={`w-full flex items-center justify-between px-3 py-1.5 text-xs text-left transition-colors cursor-pointer ${
                          sleepMinutes === -1
                            ? 'text-[var(--theme-accent)] font-semibold bg-white/[0.06]'
                            : 'text-white/70 hover:text-white hover:bg-white/[0.04]'
                        }`}
                      >
                        <span>End of video</span>
                        {sleepMinutes === -1 && <Check className="w-3.5 h-3.5" />}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* AirPlay (Apple) / Remote Cast (Windows & Browser) */}
              {isAirPlayAvailable && (
                <button
                  onClick={handleAirPlayOrCast}
                  aria-label={isApple ? 'AirPlay & Screen Mirroring' : 'Cast to Device'}
                  className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl transition-all flex items-center justify-center active:scale-95 touch-manipulation ${
                    isCasting
                      ? 'text-[var(--theme-accent)] bg-[var(--theme-accent)]/20 border border-[var(--theme-accent)]/30 shadow-sm'
                      : 'text-white/70 hover:text-white hover:bg-white/[0.08]'
                  }`}
                  title={
                    isCasting
                      ? `${isApple ? 'AirPlay' : 'Cast'} Connected (${airPlayHandoff ? 'Direct Stream' : 'Screen Mirroring'}). Click to switch mode.`
                      : isApple
                        ? 'AirPlay & Screen Mirroring'
                        : 'Cast to Device'
                  }
                >
                  <Airplay className="w-3.5 h-3.5" />
                </button>
              )}

              {onToggleMiniPlayer && (
                <button
                  onClick={onToggleMiniPlayer}
                  aria-label="Toggle picture in picture"
                  className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-white/70 hover:text-white hover:bg-white/[0.08] active:scale-95 transition-all flex items-center justify-center touch-manipulation"
                  title="Picture in Picture"
                >
                  <PictureInPicture2 className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                onClick={toggleFullscreen}
                aria-label={isFullscreen ? "Exit fullscreen" : "Enter fullscreen"}
                className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl text-white/70 hover:text-white hover:bg-white/[0.08] active:scale-95 transition-all flex items-center justify-center touch-manipulation"
                title="Fullscreen"
              >
                {isFullscreen ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Subtitle Customizer & Online Subtitles Modal */}
      <SubtitleCustomizerModal
        isOpen={isSubtitleModalOpen}
        onClose={() => setIsSubtitleModalOpen(false)}
        style={subtitleStyle}
        onStyleChange={handleSubtitleStyleChange}
        mediaTitle={channel?.name || ''}
        initialTab={subtitleModalTab}
        onAddTrack={handleAddExternalTrack}
      />
    </div>
  );
};
