export interface PortalProfile {
  id: string;
  name: string;
  portalUrl: string;
  macAddress: string;
  deviceId?: string;
  deviceId2?: string;
  serialNumber?: string;
  signature?: string;
  hwVersion?: string;
  stbType?: string;
  sendHwInfo?: boolean;
  isDemo?: boolean;
  isActive?: boolean;
  createdAt?: number;
}

export interface StalkerGenre {
  id: string;
  title: string;
  alias: string;
  censored?: number;
  count?: number;
}

export interface StalkerEPGProgram {
  id: string;
  ch_id: string;
  time: string;
  time_to: string;
  duration: number;
  name: string;
  descr: string;
  progress?: number;
}

export interface StalkerChannel {
  id: string;
  name: string;
  number: number;
  cmd: string;
  logo?: string;
  tv_genre_id: string;
  genre_title?: string;
  cur_playing?: string;
  cur_playing_desc?: string;
  next_playing?: string;
  stream_url?: string;
  has_archive?: boolean;
  hd?: boolean;
  epg?: StalkerEPGProgram[];
  is_series?: boolean;
  series_count?: number;
  season_count?: number;
  year?: string;
  rating?: string;
}

export interface ConnectionDiagnostic {
  success: boolean;
  pingMs: number;
  token?: string;
  accountValid: boolean;
  accountStatus: string;
  expiryDate?: string;
  genreCount?: number;
  channelCount?: number;
  portalName?: string;
  message: string;
  details?: any;
}

export interface PlayerStats {
  bufferLengthSec: number;
  bandwidthKbps: number;
  resolution: string;
  droppedFrames: number;
  latencySec: number;
  isLive: boolean;
  audioCodec?: string;
  videoCodec?: string;
}

export type AspectRatio = '16:9' | '4:3' | 'fill' | 'cover';
export type ViewMode = 'grid' | 'list';
export type MediaType = 'live' | 'vod' | 'series';

export interface StalkerEpisode {
  id: string;
  seriesId: string;
  seasonId?: string;
  seasonNumber: number;
  episodeNumber: number;
  name: string;
  cmd: string;
  duration?: number;
  screenshot?: string;
  description?: string;
  streamUrl?: string;
}

export interface StalkerSeason {
  seasonNumber: number;
  name: string;
  episodes: StalkerEpisode[];
}

export interface StalkerSeries {
  id: string;
  name: string;
  category_id: string;
  cover?: string;
  plot?: string;
  year?: string;
  rating?: string;
  seasons: StalkerSeason[];
}

export interface SubtitleCue {
  id?: string;
  start: number;
  end: number;
  text: string;
}

export interface SubtitleTrack {
  id: number;
  lang: string;
  label: string;
  fileUrl?: string;
  isExternal?: boolean;
  vttContent?: string;
  cues?: SubtitleCue[];
}

export interface SubtitleStyle {
  color: 'white' | 'yellow' | 'cyan' | 'green';
  size: 'sm' | 'md' | 'lg' | 'xl';
  position: 'bottom' | 'raised' | 'top';
  background: 'none' | 'pill' | 'box';
  syncOffsetSec: number;
}

export interface MediaRatings {
  imdb?: {
    rating: string; // e.g. "7.8/10"
    score: number; // e.g. 7.8
    votes?: string; // e.g. "124K"
  };
  letterboxd?: {
    rating: string; // e.g. "4/5"
    score: number; // e.g. 4.0
  };
  rottenTomatoes?: {
    rating: string; // e.g. "93%"
    score: number; // e.g. 93
    certified?: boolean;
  };
}

export interface EpisodeRatingItem {
  seasonNumber: number;
  episodeNumber: number;
  rating: number; // e.g. 9.2
  title?: string;
  votes?: string;
}

export interface SeriesRatingsMatrix {
  seriesTitle: string;
  seasonsCount: number;
  maxEpisodes: number;
  episodes: EpisodeRatingItem[];
}
