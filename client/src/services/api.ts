import {
  PortalProfile,
  StalkerGenre,
  StalkerChannel,
  StalkerEPGProgram,
  ConnectionDiagnostic,
  StalkerSeries,
  StalkerSeason,
  MediaRatings,
  SeriesRatingsMatrix
} from '../types';
import {
  CLIENT_MOCK_CHANNELS,
  CLIENT_MOCK_GENRES,
  CLIENT_MOCK_MOVIES,
  CLIENT_MOCK_SERIES,
  CLIENT_MOCK_SERIES_CATEGORIES,
  getClientMockEPG
} from './clientMockData';

const getApiBase = (): string => {
  if (typeof window !== 'undefined') {
    const { protocol, hostname } = window.location;
    const isPackagedTauri =
      protocol === 'tauri:' ||
      protocol === 'file:' ||
      hostname === 'tauri.localhost' ||
      hostname.endsWith('.tauri.localhost');
    if (isPackagedTauri) {
      return 'http://127.0.0.1:3001/api';
    }
    return '/api';
  }
  return 'http://127.0.0.1:3001/api';
};

const assertStalkerOk = (res: Response): void => {
  if (res.status === 401 && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('stbx:session-conflict'));
  }
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
};

export class StalkerApi {
  static async testConnection(profile: Partial<PortalProfile>): Promise<ConnectionDiagnostic> {
    const isDemo = profile.isDemo || !profile.portalUrl || profile.portalUrl.includes('demo');

    if (isDemo) {
      return {
        success: true,
        pingMs: 18,
        token: 'auth_tk_demo_' + Math.random().toString(36).substring(7),
        accountValid: true,
        accountStatus: 'Authorized / Active Showcase',
        expiryDate: 'Unlimited (STBX Demo Node)',
        genreCount: CLIENT_MOCK_GENRES.length,
        channelCount: CLIENT_MOCK_CHANNELS.length,
        portalName: 'STBX Cloud Showcase Gateway',
        message: 'Handshake accepted. Stalker protocol pipeline verified.'
      };
    }

    try {
      const res = await fetch(`${getApiBase()}/stalker/test-connection`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          portalUrl: profile.portalUrl,
          macAddress: profile.macAddress,
          serialNumber: profile.serialNumber,
          deviceId: profile.deviceId,
          deviceId2: profile.deviceId2,
          signature: profile.signature,
          hwVersion: profile.hwVersion,
          stbType: profile.stbType,
          sendHwInfo: profile.sendHwInfo,
          isDemo: false
        })
      });

      if (!res.ok) {
        const text = await res.text();
        return {
          success: false,
          pingMs: 0,
          accountValid: false,
          accountStatus: 'HTTP ' + res.status,
          message: text || `Portal responded with status ${res.status}`
        };
      }

      return await res.json();
    } catch (err: any) {
      return {
        success: false,
        pingMs: 0,
        accountValid: false,
        accountStatus: 'Gateway Unreachable',
        message: err.message || 'Cannot route request to portal server. Check host and port.'
      };
    }
  }

  static async clearCache(): Promise<{ success: boolean; message: string }> {
    try {
      if (typeof window !== 'undefined') {
        sessionStorage.clear();
        if ('caches' in window) {
          const keys = await window.caches.keys();
          await Promise.all(keys.map(k => window.caches.delete(k)));
        }
      }
      const res = await fetch(`${getApiBase()}/stalker/clear-cache`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' }
      });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json();
      const total =
        (data?.cleared?.endpoints ?? 0) +
        (data?.cleared?.sessions ?? 0) +
        (data?.cleared?.channels ?? 0) +
        (data?.cleared?.searches ?? 0);
      return {
        success: true,
        message: `Cleared ${total} cached portal ${total === 1 ? 'entry' : 'entries'} (sessions, endpoints, channels, and search).`
      };
    } catch (err: any) {
      return {
        success: false,
        message: err.message || 'Failed to clear server cache.'
      };
    }
  }

  static async handshake(profile: PortalProfile): Promise<{ token: string; isDemo?: boolean }> {
    const isDemo = profile.isDemo || !profile.portalUrl || profile.portalUrl.includes('demo');

    if (isDemo) {
      return { token: 'demo_session_token_' + Date.now(), isDemo: true };
    }

    try {
      const res = await fetch(`${getApiBase()}/stalker/handshake`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          portalUrl: profile.portalUrl,
          macAddress: profile.macAddress,
          serialNumber: profile.serialNumber,
          deviceId: profile.deviceId,
          deviceId2: profile.deviceId2,
          signature: profile.signature,
          hwVersion: profile.hwVersion,
          stbType: profile.stbType,
          sendHwInfo: profile.sendHwInfo,
          isDemo: false
        })
      });

      if (!res.ok) {
        throw new Error(`Handshake HTTP ${res.status}`);
      }
      return await res.json();
    } catch (err: any) {
      console.warn('Backend proxy handshake unreachable, falling back to local session:', err.message);
      return { token: 'offline_token_' + Date.now(), isDemo: true };
    }
  }

  static async getGenres(profile: PortalProfile, token: string): Promise<StalkerGenre[]> {
    const isDemo = profile.isDemo || !profile.portalUrl || profile.portalUrl.includes('demo');

    if (isDemo) {
      return CLIENT_MOCK_GENRES;
    }

    try {
      const res = await fetch(`${getApiBase()}/stalker/genres`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          portalUrl: profile.portalUrl,
          macAddress: profile.macAddress,
          token,
          isDemo: false
        })
      });

      assertStalkerOk(res);
      const data = await res.json();
      return (data.genres && Array.isArray(data.genres)) ? data.genres : [];
    } catch (err: any) {
      console.warn('Live genres fetch error:', err.message);
      return [];
    }
  }

  static async getChannels(profile: PortalProfile, token: string, genreId?: string): Promise<StalkerChannel[]> {
    const isDemo = profile.isDemo || !profile.portalUrl || profile.portalUrl.includes('demo');

    if (isDemo) {
      if (!genreId || genreId === 'all') {
        return CLIENT_MOCK_CHANNELS;
      }
      return CLIENT_MOCK_CHANNELS.filter(c => c.tv_genre_id === genreId);
    }

    try {
      const res = await fetch(`${getApiBase()}/stalker/channels`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          portalUrl: profile.portalUrl,
          macAddress: profile.macAddress,
          token,
          genreId,
          isDemo: false
        })
      });

      assertStalkerOk(res);
      const data = await res.json();
      return (data.channels && Array.isArray(data.channels)) ? data.channels : [];
    } catch (err: any) {
      console.warn('Live channels fetch error:', err.message);
      return [];
    }
  }

  static async getVodCategories(profile: PortalProfile, token: string): Promise<StalkerGenre[]> {
    const isDemo = profile.isDemo || !profile.portalUrl || profile.portalUrl.includes('demo');
    if (isDemo) {
      return [{ id: '*', title: 'All Movies', alias: 'all' }];
    }

    try {
      const res = await fetch(`${getApiBase()}/stalker/vod-categories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          portalUrl: profile.portalUrl,
          macAddress: profile.macAddress,
          token,
          isDemo: false
        })
      });

      assertStalkerOk(res);
      const data = await res.json();
      return (data.categories && data.categories.length > 0) ? data.categories : [{ id: '*', title: 'All Movies', alias: 'all' }];
    } catch (err: any) {
      return [{ id: '*', title: 'All Movies', alias: 'all' }];
    }
  }

  static async getVodItems(profile: PortalProfile, token: string, categoryId: string = '*', page: number = 1): Promise<StalkerChannel[]> {
    const isDemo = profile.isDemo || !profile.portalUrl || profile.portalUrl.includes('demo');
    if (isDemo) {
      if (!categoryId || categoryId === '*' || categoryId === 'all') {
        return CLIENT_MOCK_MOVIES;
      }
      return CLIENT_MOCK_MOVIES.filter(m => m.tv_genre_id === categoryId);
    }

    try {
      const res = await fetch(`${getApiBase()}/stalker/vod-items`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          portalUrl: profile.portalUrl,
          macAddress: profile.macAddress,
          token,
          categoryId,
          page,
          isDemo: false
        })
      });

      assertStalkerOk(res);
      const data = await res.json();
      return data.items || [];
    } catch {
      return [];
    }
  }

  static async getSeriesCategories(profile: PortalProfile, token: string): Promise<StalkerGenre[]> {
    const isDemo = profile.isDemo || !profile.portalUrl || profile.portalUrl.includes('demo');
    if (isDemo) {
      return CLIENT_MOCK_SERIES_CATEGORIES;
    }

    try {
      const res = await fetch(`${getApiBase()}/stalker/series-categories`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          portalUrl: profile.portalUrl,
          macAddress: profile.macAddress,
          token,
          isDemo: false
        })
      });

      assertStalkerOk(res);
      const data = await res.json();
      return (data.categories && data.categories.length > 0) ? data.categories : CLIENT_MOCK_SERIES_CATEGORIES;
    } catch {
      return CLIENT_MOCK_SERIES_CATEGORIES;
    }
  }

  static async getSeriesItems(profile: PortalProfile, token: string, categoryId: string = '*', page: number = 1): Promise<StalkerSeries[]> {
    const isDemo = profile.isDemo || !profile.portalUrl || profile.portalUrl.includes('demo');
    if (isDemo) {
      if (!categoryId || categoryId === '*' || categoryId === 'all') {
        return CLIENT_MOCK_SERIES;
      }
      return CLIENT_MOCK_SERIES.filter(s => s.category_id === categoryId);
    }

    try {
      const res = await fetch(`${getApiBase()}/stalker/series-items`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          portalUrl: profile.portalUrl,
          macAddress: profile.macAddress,
          token,
          categoryId,
          page,
          isDemo: false
        })
      });

      assertStalkerOk(res);
      const data = await res.json();
      return data.items || [];
    } catch {
      return [];
    }
  }

  static async getSeriesDetails(profile: PortalProfile, token: string, seriesId: string): Promise<{ seasons: StalkerSeason[] }> {
    const isDemo = profile.isDemo || !profile.portalUrl || profile.portalUrl.includes('demo');
    if (isDemo) {
      const found = CLIENT_MOCK_SERIES.find(s => s.id === seriesId);
      return { seasons: found?.seasons || [] };
    }

    try {
      const res = await fetch(`${getApiBase()}/stalker/series-details`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          portalUrl: profile.portalUrl,
          macAddress: profile.macAddress,
          token,
          seriesId,
          isDemo: false
        })
      });

      assertStalkerOk(res);
      const data = await res.json();
      return data.seasons ? data : { seasons: [] };
    } catch {
      return { seasons: [] };
    }
  }

  static async searchCatalog(
    profile: PortalProfile,
    token: string,
    query: string,
    mediaType: 'live' | 'vod' | 'series' | 'all' = 'all'
  ): Promise<StalkerChannel[]> {
    if (!query || !query.trim()) return [];

    try {
      const res = await fetch(`${getApiBase()}/stalker/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          portalUrl: profile.portalUrl,
          macAddress: profile.macAddress,
          token,
          query: query.trim(),
          mediaType,
          isDemo: profile.isDemo
        })
      });

      assertStalkerOk(res);
      const data = await res.json();
      return data.results || [];
    } catch {
      return [];
    }
  }

  static async createStreamLink(
    profile: PortalProfile,
    token: string,
    cmd: string,
    options?: { mediaType?: 'live' | 'vod' | 'series'; seriesId?: string; seasonId?: string; episodeId?: string; episodeNumber?: number | string }
  ): Promise<string> {
    const isDemo = profile.isDemo || !profile.portalUrl || profile.portalUrl.includes('demo') || (cmd && cmd.startsWith('ffmpeg https://'));

    if (isDemo && cmd) {
      return cmd.replace(/^ffmpeg\s+/, '').replace(/^auto\s+/, '').trim();
    }

    try {
      const res = await fetch(`${getApiBase()}/stalker/create-link`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          portalUrl: profile.portalUrl,
          macAddress: profile.macAddress,
          token,
          cmd,
          mediaType: options?.mediaType || (cmd?.includes('/media/') ? 'vod' : 'itv'),
          seriesId: options?.seriesId,
          seasonId: options?.seasonId,
          episodeId: options?.episodeId,
          episodeNumber: options?.episodeNumber,
          isDemo: false
        })
      });

      const data = await res.json();
      if (data.streamUrl) {
        return data.streamUrl;
      }
    } catch {
      // Fallback
    }

    return cmd ? cmd.replace(/^ffmpeg\s+/, '').replace(/^auto\s+/, '').trim() : '';
  }

  static async getEPG(channelId: string): Promise<StalkerEPGProgram[]> {
    try {
      const res = await fetch(`${getApiBase()}/stalker/epg`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ channelId })
      });
      const data = await res.json();
      if (data.epg && data.epg.length > 0) return data.epg;
    } catch {
      // ignore
    }
    return getClientMockEPG(channelId);
  }

  static async getNetworkInfo(): Promise<{ lanIp: string; proxyBase: string }> {
    try {
      const res = await fetch(`${getApiBase()}/network-info`);
      if (res.ok) {
        return await res.json();
      }
    } catch {}
    return { lanIp: '127.0.0.1', proxyBase: 'http://localhost:3001/api/stream-proxy' };
  }

  static async getMediaRatings(title: string, year?: string, type: 'movie' | 'series' = 'movie'): Promise<MediaRatings | null> {
    try {
      const params = new URLSearchParams({ title, type });
      if (year) params.append('year', year);
      const res = await fetch(`${getApiBase()}/ratings?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        return data.ratings || null;
      }
    } catch {
      // ignore
    }
    return null;
  }

  static async getSeriesRatingsMatrix(seriesTitle: string, seasons: StalkerSeason[]): Promise<SeriesRatingsMatrix | null> {
    try {
      const res = await fetch(`${getApiBase()}/ratings/series-matrix`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ seriesTitle, seasons })
      });
      if (res.ok) {
        const data = await res.json();
        return data.matrix || null;
      }
    } catch {
      // ignore
    }
    return null;
  }

  static async searchOnlineSubtitles(
    query: string,
    season?: number,
    episode?: number,
    languages: string[] = ['en'],
    imdbId?: string
  ): Promise<any[]> {
    try {
      const params = new URLSearchParams({ query, languages: languages.join(',') });
      if (season !== undefined) params.append('season', String(season));
      if (episode !== undefined) params.append('episode', String(episode));
      if (imdbId) params.append('imdbId', imdbId);
      const res = await fetch(`${getApiBase()}/subtitles/search?${params.toString()}`);
      if (res.ok) {
        const data = await res.json();
        return data.subtitles || [];
      }
    } catch {
      // ignore
    }
    return [];
  }

  static async downloadOnlineSubtitle(downloadUrl: string): Promise<string | null> {
    try {
      const res = await fetch(`${getApiBase()}/subtitles/download?url=${encodeURIComponent(downloadUrl)}`);
      if (res.ok) {
        return await res.text();
      }
    } catch {
      // ignore
    }
    return null;
  }

  static async getRecentLogs(limit: number = 10): Promise<string[]> {
    try {
      const res = await fetch(`${getApiBase()}/logs?limit=${limit}`);
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.logs)) return data.logs;
      }
    } catch {
      // ignore
    }
    return [];
  }
}
