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

export interface StalkerHandshakeResponse {
  token: string;
  random?: string;
}

export interface StalkerProfile {
  id?: string;
  name?: string;
  status?: number;
  phone?: string;
  tariff_plan?: string;
  expire_date?: string;
  active?: boolean;
  msg?: string;
  package_info?: string;
  raw?: any;
}

export interface StalkerGenre {
  id: string;
  title: string;
  alias: string;
  censored?: number;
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

export interface SubtitleTrack {
  id: number;
  lang: string;
  label: string;
  fileUrl?: string;
  isExternal?: boolean;
}

export interface MediaRatings {
  imdb?: {
    rating: string;
    score: number;
    votes?: string;
  };
  letterboxd?: {
    rating: string;
    score: number;
  };
  rottenTomatoes?: {
    rating: string;
    score: number;
    certified?: boolean;
  };
}

export interface EpisodeRatingItem {
  seasonNumber: number;
  episodeNumber: number;
  rating: number;
  title?: string;
  votes?: string;
}

export interface SeriesRatingsMatrix {
  seriesTitle: string;
  seasonsCount: number;
  maxEpisodes: number;
  episodes: EpisodeRatingItem[];
}
