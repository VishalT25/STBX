export interface PortalProfile {
  id: string;
  name: string;
  portalUrl: string;
  macAddress: string;
  deviceId?: string;
  deviceId2?: string;
  serialNumber?: string;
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
