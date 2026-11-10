import axios, { AxiosRequestConfig, AxiosResponse } from 'axios';
import {
  PortalProfile,
  StalkerHandshakeResponse,
  StalkerProfile,
  StalkerGenre,
  StalkerChannel,
  StalkerEPGProgram,
  ConnectionDiagnostic
} from './types.js';
import { MOCK_CHANNELS, MOCK_GENRES, getMockEPG } from './mockData.js';

export class StalkerService {
  /**
   * Normalize input portal URL into potential server/load.php endpoints
   */
  static resolveApiUrl(rawUrl: string): string[] {
    let clean = rawUrl.trim();
    if (!clean.startsWith('http://') && !clean.startsWith('https://')) {
      clean = 'http://' + clean;
    }
    // Remove trailing slash
    clean = clean.replace(/\/+$/, '');

    // If it already points to load.php
    if (clean.endsWith('load.php')) {
      return [clean];
    }

    // If it ends with /c
    if (clean.endsWith('/c')) {
      const base = clean.substring(0, clean.length - 2);
      return [
        `${base}/server/load.php`,
        `${base}/stalker_portal/server/load.php`,
        `${clean}/server/load.php`
      ];
    }

    // Try standard candidate paths
    return [
      `${clean}/server/load.php`,
      `${clean}/stalker_portal/server/load.php`,
      `${clean}/c/server/load.php`,
      clean
    ];
  }

  /**
   * Clean and parse Stalker JsHttpRequest response format
   */
  static parseStalkerResponse(data: any): any {
    if (!data) return {};
    if (typeof data === 'object') return data;

    let text = String(data).trim();

    // Remove JsHttpRequest comment wrappers like /*-json-*/
    if (text.startsWith('/*-json-*/')) {
      text = text.substring(10);
    }
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      try {
        return JSON.parse(jsonMatch[0]);
      } catch {
        // Continue to fallback parse
      }
    }

    try {
      return JSON.parse(text);
    } catch {
      return { raw: text };
    }
  }

  /**
   * Build spoofed hardware headers for Stalker MAG authentication
   */
  static buildHeaders(macAddress: string, token?: string): Record<string, string> {
    const formattedMac = (macAddress || '00:1A:79:00:00:00').trim().toUpperCase();

    const headers: Record<string, string> = {
      'User-Agent': 'Mozilla/5.0 (QtEmbedded; U; Linux; C) AppleWebKit/533.3 (KHTML, like Gecko) MAG200 stbapp ver: 2 rev: 250 Safari/533.3',
      'X-User-Agent': 'Model: MAG250; Link: WiFi',
      'Cookie': `mac=${encodeURIComponent(formattedMac)}; stb_lang=en; timezone=GMT; keep_alive=1`,
      'Accept': '*/*',
      'Accept-Language': 'en-US,en;q=0.9',
      'X-Requested-With': 'XMLHttpRequest'
    };

    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    return headers;
  }

  /**
   * Make HTTP request to portal with spoofed headers and failover endpoints
   */
  static async requestPortal(
    portalUrl: string,
    macAddress: string,
    params: Record<string, any>,
    token?: string,
    timeoutMs: number = 8000
  ): Promise<{ data: any; endpointUsed: string }> {
    const endpoints = this.resolveApiUrl(portalUrl);
    const headers = this.buildHeaders(macAddress, token);

    let lastError: any = null;

    for (const endpoint of endpoints) {
      try {
        const response: AxiosResponse = await axios.get(endpoint, {
          params: {
            ...params,
            JsHttpRequest: '1-xml'
          },
          headers,
          timeout: timeoutMs,
          validateStatus: (status) => status < 500
        });

        const parsed = this.parseStalkerResponse(response.data);
        return { data: parsed, endpointUsed: endpoint };
      } catch (err: any) {
        lastError = err;
      }
    }

    throw lastError || new Error(`Failed connecting to portal ${portalUrl}`);
  }

  /**
   * Perform Handshake (action=handshake)
   */
  static async handshake(portalUrl: string, macAddress: string): Promise<{ token: string; raw: any; endpoint: string }> {
    const { data, endpointUsed } = await this.requestPortal(portalUrl, macAddress, {
      type: 'stb',
      action: 'handshake',
      token: ''
    });

    const token = data?.js?.token || data?.token || '';
    return { token, raw: data, endpoint: endpointUsed };
  }

  /**
   * Get Profile (action=get_profile)
   */
  static async getProfile(portalUrl: string, macAddress: string, token: string): Promise<StalkerProfile> {
    const { data } = await this.requestPortal(
      portalUrl,
      macAddress,
      {
        type: 'stb',
        action: 'get_profile',
        hd: 1,
        stb_type: 'MAG250',
        auth_second_step: 1
      },
      token
    );

    const js = data?.js || data;
    return {
      id: js?.id,
      name: js?.name || js?.login || 'MAG User',
      status: js?.status ?? 1,
      phone: js?.phone,
      tariff_plan: js?.tariff_plan_name || js?.tariff_plan || 'Standard Tier',
      expire_date: js?.end_date || js?.expire_date || 'Active',
      active: js?.status === 1 || js?.status === undefined || js?.active === true,
      msg: js?.msg,
      package_info: js?.package_info,
      raw: js
    };
  }

  /**
   * Get Genres / Categories (action=get_genres)
   */
  static async getGenres(portalUrl: string, macAddress: string, token: string): Promise<StalkerGenre[]> {
    const { data } = await this.requestPortal(
      portalUrl,
      macAddress,
      {
        type: 'itv',
        action: 'get_genres'
      },
      token
    );

    const items = data?.js || data?.data || [];
    if (!Array.isArray(items)) {
      return [{ id: 'all', title: 'All Channels', alias: 'all' }];
    }

    const mapped: StalkerGenre[] = items.map((g: any) => ({
      id: String(g.id || g.genre_id || 'all'),
      title: g.title || g.name || 'Category',
      alias: g.alias || String(g.id),
      censored: g.censored
    }));

    // Ensure 'all' is always at the top
    return [{ id: 'all', title: 'All Channels', alias: 'all' }, ...mapped];
  }

  /**
   * Get Channels (action=get_ordered_list)
   */
  static async getChannels(
    portalUrl: string,
    macAddress: string,
    token: string,
    genreId?: string
  ): Promise<StalkerChannel[]> {
    const targetGenre = !genreId || genreId === 'all' ? '*' : genreId;

    const { data } = await this.requestPortal(
      portalUrl,
      macAddress,
      {
        type: 'itv',
        action: 'get_ordered_list',
        genre: targetGenre,
        fav: 0,
        sortby: 'number'
      },
      token
    );

    const jsData = data?.js?.data || data?.js || data?.data || [];
    if (!Array.isArray(jsData)) {
      return [];
    }

    return jsData.map((item: any, idx: number) => ({
      id: String(item.id || `ch-${idx + 1}`),
      name: item.name || item.title || `Channel ${item.number || idx + 1}`,
      number: Number(item.number || idx + 1),
      cmd: item.cmd || '',
      logo: item.logo ? (item.logo.startsWith('http') ? item.logo : `${portalUrl.replace(/\/server\/load\.php/, '')}/${item.logo}`) : undefined,
      tv_genre_id: String(item.tv_genre_id || item.genre_id || 'all'),
      cur_playing: item.cur_playing || item.current_program || undefined,
      cur_playing_desc: item.cur_playing_desc || undefined,
      next_playing: item.next_playing || undefined,
      has_archive: Boolean(item.has_archive || item.archive === 1),
      hd: Boolean(item.hd || item.name?.toUpperCase().includes('HD'))
    }));
  }

  /**
   * Create Link / Resolve Playable Stream URL (action=create_link)
   */
  static async createLink(
    portalUrl: string,
    macAddress: string,
    token: string,
    cmd: string
  ): Promise<string> {
    const { data } = await this.requestPortal(
      portalUrl,
      macAddress,
      {
        type: 'itv',
        action: 'create_link',
        cmd: cmd
      },
      token
    );

    let rawCmd = data?.js?.cmd || data?.cmd || '';
    if (!rawCmd && data?.js?.url) {
      rawCmd = data.js.url;
    }

    // Clean cmd prefixes like "ffmpeg http://..." or "auto /..."
    let streamUrl = rawCmd;
    if (streamUrl.startsWith('ffmpeg ')) {
      streamUrl = streamUrl.replace(/^ffmpeg\s+/, '');
    } else if (streamUrl.startsWith('auto ')) {
      streamUrl = streamUrl.replace(/^auto\s+/, '');
    }

    // Trim whitespace
    streamUrl = streamUrl.trim();

    if (!streamUrl) {
      throw new Error(`Could not resolve stream URL for command: ${cmd}`);
    }

    return streamUrl;
  }

  /**
   * Live Connection Diagnostics
   */
  static async testConnection(portalUrl: string, macAddress: string): Promise<ConnectionDiagnostic> {
    const start = Date.now();
    try {
      // 1. Handshake
      const { token, endpoint } = await this.handshake(portalUrl, macAddress);
      const pingMs = Date.now() - start;

      if (!token) {
        return {
          success: false,
          pingMs,
          accountValid: false,
          accountStatus: 'Token Missing',
          message: `Portal reached at ${endpoint}, but no session token was granted. Please verify MAC authorization.`
        };
      }

      // 2. Profile Check
      let profile: StalkerProfile | null = null;
      try {
        profile = await this.getProfile(portalUrl, macAddress, token);
      } catch (err: any) {
        // Handshake succeeded even if profile endpoint is restricted
      }

      // 3. Test Genres Fetch
      let genres: StalkerGenre[] = [];
      try {
        genres = await this.getGenres(portalUrl, macAddress, token);
      } catch (err: any) {
        // Genres might fail if unauthorized
      }

      const isValid = profile?.active !== false && (!profile?.msg || !profile.msg.toLowerCase().includes('denied'));

      return {
        success: true,
        pingMs,
        token: token ? `${token.substring(0, 10)}...` : undefined,
        accountValid: isValid,
        accountStatus: isValid ? 'Authenticated & Active' : (profile?.msg || 'Pending Activation'),
        expiryDate: profile?.expire_date || 'Active Subscription',
        genreCount: genres.length,
        portalName: profile?.name || 'Stalker / Ministra MAG Portal',
        message: 'Successfully established connection and handshake with Stalker portal.'
      };
    } catch (err: any) {
      const pingMs = Date.now() - start;
      return {
        success: false,
        pingMs,
        accountValid: false,
        accountStatus: 'Connection Failed',
        message: err.message || 'Unable to connect to Stalker portal. Verify URL and network connectivity.',
        details: err.code || err.name
      };
    }
  }

  /**
   * Demo Mode Handlers (Fallback for immediate exploration without live portal)
   */
  static getDemoGenres(): StalkerGenre[] {
    return MOCK_GENRES;
  }

  static getDemoChannels(genreId?: string): StalkerChannel[] {
    if (!genreId || genreId === 'all') {
      return MOCK_CHANNELS;
    }
    return MOCK_CHANNELS.filter(c => c.tv_genre_id === genreId);
  }

  static getDemoEPG(channelId: string): StalkerEPGProgram[] {
    return getMockEPG(channelId);
  }
}
