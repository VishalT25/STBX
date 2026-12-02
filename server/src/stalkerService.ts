import axios, { AxiosRequestConfig, AxiosResponse } from 'axios';
import crypto from 'crypto';
import https from 'https';
import {
  PortalProfile,
  StalkerHandshakeResponse,
  StalkerProfile,
  StalkerGenre,
  StalkerChannel,
  StalkerEPGProgram,
  ConnectionDiagnostic,
  StalkerSeries,
  StalkerSeason,
  StalkerEpisode
} from './types.js';
import { MOCK_CHANNELS, MOCK_GENRES, MOCK_MOVIES, MOCK_SERIES, MOCK_SERIES_CATEGORIES, getMockEPG } from './mockData.js';

export class StalkerService {
  private static httpsAgent = new https.Agent({
    rejectUnauthorized: false
  });

  // Pin proven working API endpoint for each portal URL
  private static workingEndpointCache: Record<string, string> = {};

  // Active session cache & handshake deduplication to avoid invalidating Stalker tokens
  private static sessionCache: Record<string, { token: string; endpoint: string; raw: any; timestamp: number }> = {};
  private static inFlightHandshakes: Record<string, Promise<{ token: string; raw: any; endpoint: string }>> = {};

  /**
   * Clear all in-memory portal endpoint, session, channel, and search caches
   */
  static clearCache(): { cleared: { endpoints: number; sessions: number; channels: number; searches: number } } {
    const cleared = {
      endpoints: Object.keys(this.workingEndpointCache).length,
      sessions: Object.keys(this.sessionCache).length,
      channels: Object.keys(this.itvChannelsCache).length,
      searches: Object.keys(this.searchCache).length
    };
    this.workingEndpointCache = {};
    this.sessionCache = {};
    this.itvChannelsCache = {};
    this.searchCache = {};
    return { cleared };
  }

  /**
   * Derive a deterministic 13-character Infomir MAG serial number and SHA-256 device IDs
   */
  static deriveHardwareIdentity(
    macAddress: string,
    hw?: {
      serialNumber?: string;
      deviceId?: string;
      deviceId2?: string;
      signature?: string;
      hwVersion?: string;
      stbType?: string;
      sendHwInfo?: boolean;
    }
  ): {
    serialNumber: string;
    deviceId: string;
    deviceId2: string;
    signature: string;
    hwVersion: string;
    stbType: string;
    sendHwInfo: boolean;
  } {
    const cleanMac = (macAddress || '00:1A:79:00:00:00').trim().toUpperCase();

    let serialNumber = hw?.serialNumber?.trim().toUpperCase();
    if (!serialNumber) {
      let hash = 2166136261;
      for (let i = 0; i < cleanMac.length; i++) {
        hash ^= cleanMac.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
      }
      const unsigned = hash >>> 0;
      const month = String((unsigned % 12) + 1).padStart(2, '0');
      const year = String(2017 + ((unsigned >>> 4) % 7));
      const hex = unsigned.toString(16).toUpperCase().padStart(8, '0').slice(0, 6);
      serialNumber = `${month}${year}N${hex}`;
    }

    const deviceId =
      hw?.deviceId?.trim().toUpperCase() ||
      crypto.createHash('sha256').update(cleanMac).digest('hex').toUpperCase();
    const deviceId2 =
      hw?.deviceId2?.trim().toUpperCase() ||
      crypto.createHash('sha256').update(`${serialNumber}:${cleanMac}`).digest('hex').toUpperCase();
    const signature =
      hw?.signature?.trim().toUpperCase() ||
      crypto
        .createHash('sha256')
        .update(`${serialNumber}${cleanMac}${deviceId}${deviceId2}`)
        .digest('hex')
        .toUpperCase();

    return {
      serialNumber,
      deviceId,
      deviceId2,
      signature,
      hwVersion: hw?.hwVersion?.trim() || '1.7-BD-00',
      stbType: hw?.stbType?.trim().toUpperCase() || 'MAG250',
      sendHwInfo: hw?.sendHwInfo === true
    };
  }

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

    const hosts: string[] = [clean];
    if (clean.startsWith('http://')) {
      hosts.push(clean.replace('http://', 'https://'));
    } else if (clean.startsWith('https://')) {
      hosts.push(clean.replace('https://', 'http://'));
    }

    const endpoints: string[] = [];
    for (const host of hosts) {
      if (host.endsWith('/c')) {
        const base = host.substring(0, host.length - 2);
        endpoints.push(
          `${host}/server/load.php`,
          `${base}/server/load.php`,
          `${base}/stalker_portal/server/load.php`,
          host
        );
      } else {
        endpoints.push(
          `${host}/c/server/load.php`,
          `${host}/server/load.php`,
          `${host}/stalker_portal/server/load.php`,
          host
        );
      }
    }

    return Array.from(new Set(endpoints));
  }

  /**
   * Clean and parse Stalker JsHttpRequest response format
   */
  static parseStalkerResponse(data: any): any {
    if (!data) return null;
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
        // Fallback
      }
    }

    try {
      return JSON.parse(text);
    } catch {
      return null;
    }
  }

  /**
   * Build spoofed hardware headers for Stalker MAG authentication
   */
  static buildHeaders(macAddress: string, token?: string, endpoint?: string): Record<string, string> {
    const formattedMac = (macAddress || '00:1A:79:00:00:00').trim().toUpperCase();

    const headers: Record<string, string> = {
      'User-Agent': 'Mozilla/5.0 (QtEmbedded; U; Linux; C) AppleWebKit/533.3 (KHTML, like Gecko) MAG200 stbapp ver: 4 rev: 272 Safari/533.3',
      'X-User-Agent': 'Model: MAG250; Link: WiFi',
      'Cookie': `mac=${formattedMac}; stb_lang=en; timezone=GMT; keep_alive=1`,
      'Accept': '*/*',
      'Accept-Language': 'en-US,en;q=0.9',
      'X-Requested-With': 'XMLHttpRequest',
      'Pragma': 'no-cache',
      'Cache-Control': 'no-cache'
    };

    if (endpoint) {
      try {
        const parsed = new URL(endpoint);
        const origin = `${parsed.protocol}//${parsed.host}`;
        headers['Referer'] = `${origin}/c/`;
        headers['Origin'] = origin;
      } catch {
        // ignore
      }
    }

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
    timeoutMs: number = 7000
  ): Promise<{ data: any; endpointUsed: string }> {
    const cleanUrl = portalUrl.trim().replace(/\/+$/, '');
    const cachedEndpoint = this.workingEndpointCache[cleanUrl];
    const resolved = this.resolveApiUrl(portalUrl);
    const endpoints = cachedEndpoint
      ? [cachedEndpoint, ...resolved.filter(e => e !== cachedEndpoint)]
      : resolved;

    let lastError: any = null;

    for (const endpoint of endpoints) {
      const headers = this.buildHeaders(macAddress, token, endpoint);

      // 1. Try GET
      try {
        const response: AxiosResponse = await axios.get(endpoint, {
          params: {
            ...params,
            ...(token ? { token } : {}),
            JsHttpRequest: '1-xml'
          },
          headers,
          timeout: timeoutMs,
          httpsAgent: this.httpsAgent,
          validateStatus: (status) => status >= 200 && status < 400
        });

        const parsed = this.parseStalkerResponse(response.data);
        if (parsed && (parsed.js !== undefined || parsed.data !== undefined || parsed.token !== undefined)) {
          this.workingEndpointCache[cleanUrl] = endpoint;
          return { data: parsed, endpointUsed: endpoint };
        }
        if (typeof response.data === 'string' && response.data.toLowerCase().includes('authorization failed')) {
          throw new Error('Authorization failed (portal rejected token or device verification)');
        }
      } catch (err: any) {
        if (err?.message?.includes('Authorization failed')) throw err;
        lastError = err;
      }

      // 2. Try POST fallback on same endpoint
      try {
        const postData = new URLSearchParams();
        for (const [k, v] of Object.entries(params)) {
          postData.append(k, String(v));
        }
        if (token) postData.append('token', token);
        postData.append('JsHttpRequest', '1-xml');

        const postResponse: AxiosResponse = await axios.post(endpoint, postData.toString(), {
          headers: {
            ...headers,
            'Content-Type': 'application/x-www-form-urlencoded'
          },
          timeout: timeoutMs,
          httpsAgent: this.httpsAgent,
          validateStatus: (status) => status >= 200 && status < 400
        });

        const parsed = this.parseStalkerResponse(postResponse.data);
        if (parsed && (parsed.js !== undefined || parsed.data !== undefined || parsed.token !== undefined)) {
          this.workingEndpointCache[cleanUrl] = endpoint;
          return { data: parsed, endpointUsed: endpoint };
        }
        if (typeof postResponse.data === 'string' && postResponse.data.toLowerCase().includes('authorization failed')) {
          throw new Error('Authorization failed (portal rejected token or device verification)');
        }
      } catch (err: any) {
        if (err?.message?.includes('Authorization failed')) throw err;
        lastError = err;
      }
    }

    throw lastError || new Error(`Failed connecting to portal ${portalUrl}`);
  }

  /**
   * Perform Handshake (action=handshake) with session caching & deduplication
   */
  static async handshake(
    portalUrl: string,
    macAddress: string,
    hw?: {
      serialNumber?: string;
      deviceId?: string;
      deviceId2?: string;
      signature?: string;
      hwVersion?: string;
      stbType?: string;
      sendHwInfo?: boolean;
    }
  ): Promise<{ token: string; raw: any; endpoint: string }> {
    const identity = this.deriveHardwareIdentity(macAddress, hw);
    const key = `${portalUrl.trim().replace(/\/+$/, '')}:${macAddress.trim().toUpperCase()}:${identity.serialNumber}:${identity.deviceId}:${identity.sendHwInfo}`;

    // Deduplicate in-flight handshake
    const inFlight = this.inFlightHandshakes[key];
    if (inFlight) {
      return inFlight;
    }

    // Reuse session if active within 5 minutes
    const cached = this.sessionCache[key];
    if (cached && Date.now() - cached.timestamp < 5 * 60 * 1000) {
      return { token: cached.token, raw: cached.raw, endpoint: cached.endpoint };
    }

    const handshakePromise = (async () => {
      try {
        const prehash = crypto.createHash('sha1').update(identity.serialNumber).digest('hex').toUpperCase();
        const { data, endpointUsed } = await this.requestPortal(portalUrl, macAddress, {
          type: 'stb',
          action: 'handshake',
          token: '',
          stb_type: identity.stbType,
          sn: identity.serialNumber,
          prehash
        });

        const token = data?.js?.token || data?.token || '';
        const random = data?.js?.random || '';
        if (token) {
          try {
            await this.getProfile(portalUrl, macAddress, token, hw, random);
          } catch {
            // continue
          }
          this.sessionCache[key] = { token, raw: data, endpoint: endpointUsed, timestamp: Date.now() };
        }
        return { token, raw: data, endpoint: endpointUsed };
      } finally {
        delete this.inFlightHandshakes[key];
      }
    })();

    this.inFlightHandshakes[key] = handshakePromise;
    return handshakePromise;
  }

  /**
   * Get Profile (action=get_profile)
   */
  static async getProfile(
    portalUrl: string,
    macAddress: string,
    token: string,
    hw?: {
      serialNumber?: string;
      deviceId?: string;
      deviceId2?: string;
      signature?: string;
      hwVersion?: string;
      stbType?: string;
      sendHwInfo?: boolean;
    },
    random?: string
  ): Promise<StalkerProfile> {
    const identity = this.deriveHardwareIdentity(macAddress, hw);
    const cleanMac = (macAddress || '00:1A:79:00:00:00').trim().toUpperCase();
    const prehash = crypto.createHash('sha1').update(identity.serialNumber).digest('hex').toUpperCase();
    const metrics = JSON.stringify({
      mac: cleanMac,
      model: identity.stbType,
      type: 'STB',
      random: random || '',
      sn: identity.serialNumber
    });
    const profileParams: Record<string, any> = {
      type: 'stb',
      action: 'get_profile',
      hd: 1,
      not_valid_token: 0,
      video_out: 'hdmi',
      num_banks: 2,
      stb_type: identity.stbType,
      sn: identity.serialNumber,
      metrics,
      prehash,
      auth_second_step: 1,
      ver: 'ImageDescription: 0.2.18-r14-pub-250; ImageDate: Fri Jan 15 15:20:44 EET 2016; PORTAL version: 5.1.0; API Version: JS API version: 328; STB API version: 134; Player Engine version: 0x566'
    };

    if (identity.sendHwInfo) {
      profileParams.device_id = identity.deviceId;
      profileParams.device_id2 = identity.deviceId2;
      profileParams.signature = identity.signature;
      profileParams.hw_version = identity.hwVersion;
    }

    const { data } = await this.requestPortal(
      portalUrl,
      macAddress,
      profileParams,
      token
    );

    const js = data?.js || data;
    const isBlocked = String(js?.blocked) === '1';
    const isAuthAccess = js?.auth_access === true || js?.auth_access === 1 || js?.auth_access === '1';
    const isActive = !isBlocked && (isAuthAccess || js?.status === '1' || js?.status === 1 || js?.status === '0' || js?.status === 0);
    const expireDate = js?.expire_billing_date || js?.end_date || js?.expire_date || 'Active Subscription';

    return {
      id: js?.id,
      name: js?.login || js?.fname || js?.name || 'MAG User',
      status: Number(js?.status ?? 1),
      phone: js?.phone,
      tariff_plan: js?.tariff_plan_name || js?.tariff_plan || 'Standard Tier',
      expire_date: expireDate,
      active: isActive,
      msg: js?.msg,
      package_info: js?.package_info,
      raw: js
    };
  }

  private static itvChannelsCache: { [key: string]: { channels: StalkerChannel[]; timestamp: number } } = {};
  private static searchCache: Record<string, { results: StalkerChannel[]; timestamp: number }> = {};

  /**
   * Helper to deduplicate category and genre lists
   */
  static deduplicateGenres(genres: StalkerGenre[], defaultTitle: string = 'All Channels'): StalkerGenre[] {
    const seen = new Set<string>();
    const result: StalkerGenre[] = [];

    // Ensure single 'all' entry first
    result.push({ id: 'all', title: defaultTitle, alias: 'all' });
    seen.add('all');
    seen.add('*');
    seen.add(defaultTitle.toLowerCase());

    for (const g of genres) {
      const idKey = String(g.id || '').trim().toLowerCase();
      const titleKey = String(g.title || '').trim().toLowerCase();

      if (!titleKey || idKey === 'all' || idKey === '*' || titleKey === 'all' || titleKey === defaultTitle.toLowerCase()) {
        continue;
      }
      if (seen.has(idKey) || seen.has(titleKey)) {
        continue;
      }
      seen.add(idKey);
      seen.add(titleKey);
      result.push({
        id: String(g.id),
        title: g.title,
        alias: g.alias || String(g.id),
        censored: g.censored
      });
    }
    return result;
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

    return this.deduplicateGenres(mapped, 'All Channels');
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
        sortby: 'number',
        p: 1
      },
      token
    );

    const firstPageItems = data?.js?.data || data?.js || data?.data || [];
    if (!Array.isArray(firstPageItems)) {
      return [];
    }

    let allItems = [...firstPageItems];
    const totalItems = parseInt(data?.js?.total_items || '0', 10);
    const maxPageItems = data?.js?.max_page_items || 14;

    // If more channels exist, fetch up to 4 more pages sequentially without overwhelming the server
    if (totalItems > firstPageItems.length) {
      const pagesToFetch = Math.min(Math.ceil(totalItems / maxPageItems), 5);
      for (let p = 2; p <= pagesToFetch; p++) {
        try {
          const res = await this.requestPortal(
            portalUrl,
            macAddress,
            { type: 'itv', action: 'get_ordered_list', genre: targetGenre, fav: 0, sortby: 'number', p },
            token,
            4000
          );
          const pageItems = res.data?.js?.data || [];
          if (Array.isArray(pageItems) && pageItems.length > 0) {
            allItems = allItems.concat(pageItems);
          } else {
            break;
          }
        } catch {
          break;
        }
      }
    }

    return allItems.map((item: any, idx: number) => ({
      id: String(item.id || `ch-${idx + 1}`),
      name: item.name || item.title || `Channel ${item.number || idx + 1}`,
      number: Number(item.number || idx + 1),
      cmd: item.cmd || '',
      logo: item.logo ? (item.logo.startsWith('http') ? item.logo : `${portalUrl.replace(/\/+$/, '')}/${item.logo.replace(/^\/+/, '')}`) : undefined,
      tv_genre_id: String(item.tv_genre_id || item.genre_id || 'all'),
      cur_playing: item.cur_playing || item.current_program || undefined,
      cur_playing_desc: item.cur_playing_desc || undefined,
      next_playing: item.next_playing || undefined,
      has_archive: Boolean(item.has_archive || item.archive === 1),
      hd: Boolean(item.hd || item.name?.toUpperCase().includes('HD'))
    }));
  }

  /**
   * Get VOD / Movies Categories (type=vod, action=get_categories)
   */
  static async getVodCategories(portalUrl: string, macAddress: string, token: string): Promise<StalkerGenre[]> {
    const { data } = await this.requestPortal(
      portalUrl,
      macAddress,
      {
        type: 'vod',
        action: 'get_categories'
      },
      token
    );

    const items = data?.js || data?.data || [];
    if (!Array.isArray(items)) {
      return [{ id: 'all', title: 'All Movies', alias: 'all' }];
    }

    const mapped: StalkerGenre[] = items.map((g: any) => ({
      id: String(g.id || g.category_id || 'all'),
      title: g.title || g.name || 'Category',
      alias: g.alias || String(g.id),
      censored: g.censored
    }));

    return this.deduplicateGenres(mapped, 'All Movies');
  }

  /**
   * Get All ITV Channels in one request (with memory caching for instant search)
   */
  static async getAllChannels(portalUrl: string, macAddress: string, token: string): Promise<StalkerChannel[]> {
    const cacheKey = `${portalUrl}:${macAddress}`;
    const cached = this.itvChannelsCache[cacheKey];
    if (cached && Date.now() - cached.timestamp < 10 * 60 * 1000) {
      return cached.channels;
    }

    try {
      const { data } = await this.requestPortal(
        portalUrl,
        macAddress,
        {
          type: 'itv',
          action: 'get_all_channels'
        },
        token,
        15000
      );

      const jsData = data?.js?.data || data?.js || [];
      if (Array.isArray(jsData) && jsData.length > 0) {
        const mapped: StalkerChannel[] = jsData.map((item: any, idx: number) => ({
          id: String(item.id || `ch-${idx + 1}`),
          name: item.name || item.title || `Channel ${item.number || idx + 1}`,
          number: Number(item.number || idx + 1),
          cmd: item.cmd || '',
          logo: item.logo ? (item.logo.startsWith('http') ? item.logo : `${portalUrl.replace(/\/+$/, '')}/${item.logo.replace(/^\/+/, '')}`) : undefined,
          tv_genre_id: String(item.tv_genre_id || item.genre_id || 'all'),
          cur_playing: item.cur_playing || item.current_program || undefined,
          cur_playing_desc: item.cur_playing_desc || undefined,
          next_playing: item.next_playing || undefined,
          has_archive: Boolean(item.has_archive || item.archive === 1),
          hd: Boolean(item.hd || item.name?.toUpperCase().includes('HD'))
        }));
        this.itvChannelsCache[cacheKey] = { channels: mapped, timestamp: Date.now() };
        return mapped;
      }
    } catch (e: any) {
      console.warn('get_all_channels error:', e.message);
    }
    return this.getChannels(portalUrl, macAddress, token, 'all');
  }

  /**
   * Global Universal Search across entire channel and movie libraries
   */
  static async searchCatalog(
    portalUrl: string,
    macAddress: string,
    token: string,
    query: string,
    mediaType: 'live' | 'vod' | 'series' | 'all' = 'all'
  ): Promise<StalkerChannel[]> {
    const q = query.trim().toLowerCase();
    if (!q) return [];

    const cacheKey = `${portalUrl}:${macAddress}:${mediaType}:${q}`;
    const cached = this.searchCache[cacheKey];
    if (cached && Date.now() - cached.timestamp < 10 * 60 * 1000) {
      return cached.results;
    }

    const tokens = q.split(/\s+/).filter(t => t.length > 0);

    const searchLive = async (): Promise<StalkerChannel[]> => {
      // 1. Try server-side query if supported by Stalker portal
      try {
        const { data } = await this.requestPortal(
          portalUrl,
          macAddress,
          {
            type: 'itv',
            action: 'get_ordered_list',
            genre: '*',
            search: query.trim(),
            sortby: 'number',
            p: 1
          },
          token,
          5000
        );
        const serverResults = data?.js?.data || data?.js || [];
        if (Array.isArray(serverResults) && serverResults.length > 0) {
          // Check if server actually respected the search filter or just returned page 1 unfiltered
          const matching = serverResults.filter((item: any) => {
            const name = (item.name || item.title || '').toLowerCase();
            const cur = (item.cur_playing || item.current_program || '').toLowerCase();
            return name.includes(q) || cur.includes(q);
          });

          if (matching.length > 0) {
            return matching.map((item: any, idx: number) => ({
              id: String(item.id || `ch-${idx + 1}`),
              name: item.name || item.title || `Channel ${item.number || idx + 1}`,
              number: Number(item.number || idx + 1),
              cmd: item.cmd || '',
              logo: item.logo ? (item.logo.startsWith('http') ? item.logo : `${portalUrl.replace(/\/+$/, '')}/${item.logo.replace(/^\/+/, '')}`) : undefined,
              tv_genre_id: String(item.tv_genre_id || item.genre_id || 'all'),
              cur_playing: item.cur_playing || item.current_program || undefined,
              cur_playing_desc: item.cur_playing_desc || undefined,
              next_playing: item.next_playing || undefined,
              has_archive: Boolean(item.has_archive || item.archive === 1),
              hd: Boolean(item.hd || item.name?.toUpperCase().includes('HD'))
            }));
          }
        }
      } catch {
        // Fall back to memory channel matching
      }

      // 2. Fall back to cached or local channels
      try {
        const all = await this.getAllChannels(portalUrl, macAddress, token);
        const scored: { channel: StalkerChannel; score: number }[] = [];

        for (const c of all) {
          const name = c.name.toLowerCase();
          const cur = (c.cur_playing || '').toLowerCase();
          const desc = (c.cur_playing_desc || '').toLowerCase();
          const num = String(c.number);

          let score = 0;
          if (name === q) score += 200;
          else if (num === q) score += 180;
          else if (name.startsWith(q)) score += 140;
          else if (name.includes(q)) score += 100;
          else if (cur.includes(q)) score += 80;
          else if (desc.includes(q)) score += 50;
          else {
            // Token matching (e.g. "raptors game" -> matches "raptors" in name)
            const matchedNameTokens = tokens.filter(t => name.includes(t));
            const matchedCurTokens = tokens.filter(t => cur.includes(t) || desc.includes(t));
            const totalMatched = new Set([...matchedNameTokens, ...matchedCurTokens]).size;

            if (totalMatched === tokens.length) {
              score += 70; // All words found
            } else if (matchedNameTokens.length > 0) {
              score += 30 * matchedNameTokens.length;
            } else if (matchedCurTokens.length > 0) {
              score += 20 * matchedCurTokens.length;
            }
          }

          if (score > 0) {
            scored.push({ channel: c, score });
          }
        }

        scored.sort((a, b) => b.score - a.score);
        return scored.slice(0, 100).map(s => s.channel);
      } catch (err: any) {
        console.warn('Live search error:', err.message);
        return [];
      }
    };

    const searchVod = async (): Promise<StalkerChannel[]> => {
      try {
        const { data } = await this.requestPortal(
          portalUrl,
          macAddress,
          {
            type: 'vod',
            action: 'get_ordered_list',
            category: '*',
            search: query.trim(),
            p: 1,
            sortby: 'added'
          },
          token,
          8000
        );

        const jsData = data?.js?.data || data?.js || [];
        if (!Array.isArray(jsData)) return [];

        return jsData.map((item: any, idx: number) => {
          const isSeries = StalkerService.isItemSeries(item);
          let seriesCount: number | undefined = undefined;
          if (Array.isArray(item.series)) {
            seriesCount = item.series.length;
          } else if (typeof item.series === 'string' && item.series.includes(',')) {
            seriesCount = item.series.split(',').length;
          }
          const epMatch = (item.name || item.title || '').match(/(\d+)\s*episodes?\s*available/i);
          if (epMatch) {
            seriesCount = parseInt(epMatch[1], 10);
          }

          return {
            id: String(item.id || `vod-${idx + 1}`),
            name: item.name || item.title || `Title ${idx + 1}`,
            number: idx + 1,
            cmd: item.cmd || (item.id ? `/media/${item.id}.mpg` : ''),
            logo: item.screenshot_uri
              ? (item.screenshot_uri.startsWith('http') ? item.screenshot_uri : `${portalUrl.replace(/\/+$/, '')}/${item.screenshot_uri.replace(/^\/+/, '')}`)
              : undefined,
            tv_genre_id: String(item.category_id || '*'),
            cur_playing: item.year || item.genres_str
              ? `${item.year || ''} • ${item.genres_str || ''}`.trim()
              : (isSeries ? 'TV Series' : 'Feature Film'),
            cur_playing_desc: item.description || item.plot || undefined,
            hd: Boolean(item.hd || item.name?.toUpperCase().includes('HD') || item.name?.toUpperCase().includes('4K')),
            is_series: isSeries,
            series_count: seriesCount,
            year: item.year || undefined,
            rating: item.rating_kinopoisk || item.rating_imdb || item.rating || undefined
          };
        });
      } catch (err: any) {
        console.warn('VOD search error:', err.message);
        return [];
      }
    };

    const searchSeries = async (): Promise<StalkerChannel[]> => {
      try {
        const { data } = await this.requestPortal(
          portalUrl,
          macAddress,
          {
            type: 'series',
            action: 'get_ordered_list',
            category: '*',
            search: query.trim(),
            p: 1,
            sortby: 'added'
          },
          token,
          8000
        );

        const jsData = data?.js?.data || data?.js || [];
        if (!Array.isArray(jsData)) return [];

        return jsData.map((item: any, idx: number) => ({
          id: String(item.id || `series-${idx + 1}`),
          name: item.name || item.title || `Series ${idx + 1}`,
          number: idx + 1,
          cmd: item.cmd || '',
          logo: item.screenshot_uri
            ? (item.screenshot_uri.startsWith('http') ? item.screenshot_uri : `${portalUrl.replace(/\/+$/, '')}/${item.screenshot_uri.replace(/^\/+/, '')}`)
            : undefined,
          tv_genre_id: 'series',
          cur_playing: item.year || 'TV Series',
          cur_playing_desc: item.description || item.plot || undefined,
          hd: Boolean(item.hd || item.name?.toUpperCase().includes('HD')),
          is_series: true,
          year: item.year || undefined,
          rating: item.rating_kinopoisk || item.rating_imdb || item.rating || undefined
        }));
      } catch (err: any) {
        console.warn('Series search error:', err.message);
        return [];
      }
    };

    let finalResults: StalkerChannel[] = [];
    if (mediaType === 'live') {
      finalResults = await searchLive();
    } else if (mediaType === 'vod') {
      finalResults = await searchVod();
    } else if (mediaType === 'series') {
      finalResults = await searchSeries();
    } else {
      // Universal search across Live TV, Movies (VOD), and TV Series
      const settled = await Promise.allSettled([searchLive(), searchVod(), searchSeries()]);
      const combined: StalkerChannel[] = [];
      const seenIds = new Set<string>();

      for (const res of settled) {
        if (res.status === 'fulfilled' && Array.isArray(res.value)) {
          for (const item of res.value) {
            if (!seenIds.has(item.id)) {
              seenIds.add(item.id);
              combined.push(item);
            }
          }
        }
      }
      finalResults = combined.slice(0, 150);
    }

    this.searchCache[cacheKey] = { results: finalResults, timestamp: Date.now() };
    return finalResults;
  }

  /**
   * Determine if a Stalker catalog item is a TV Series vs a Feature Film
   */
  static isItemSeries(item: any): boolean {
    if (!item) return false;

    // 1. Explicit Stalker series properties
    // If is_series is explicitly 1, or is_season is 1, it's a TV Series
    if (item.is_series === 1 || item.is_series === '1' || item.is_series === true) return true;
    if (item.is_season === 1 || item.is_season === '1') return true;

    // Check if series array has valid numeric episode entries
    if (Array.isArray(item.series) && item.series.length > 0) {
      const validEps = item.series.filter((n: any) => n !== null && n !== '' && n !== 0 && n !== '0');
      if (validEps.length > 0) return true;
    }

    // 2. Strict Title heuristics - ONLY match explicit Season / Episode markers
    const name = String(item.name || item.title || '').trim();
    if (/\b(?:Season|Seasons)\s*\d+\b/i.test(name)) return true;
    if (/\b\d+\s*episodes?\s*available\b/i.test(name)) return true;
    if (/\bS\d{1,2}\s*E\d{1,2}\b/i.test(name)) return true;
    if (/\b(?:Complete\s+Series|Mini[- ]?series|Television\s+Series)\b/i.test(name)) return true;

    // Everything else in VOD is a Movie / Feature Film!
    return false;
  }

  /**
   * Get VOD / Movies & Series List (type=vod, action=get_ordered_list)
   */
  static async getVodItems(
    portalUrl: string,
    macAddress: string,
    token: string,
    categoryId: string = '*',
    page: number = 1
  ): Promise<StalkerChannel[]> {
    const { data } = await this.requestPortal(
      portalUrl,
      macAddress,
      {
        type: 'vod',
        action: 'get_ordered_list',
        category: (!categoryId || categoryId === 'all') ? '*' : categoryId,
        p: page,
        sortby: 'added'
      },
      token
    );

    const jsData = data?.js?.data || data?.js || [];
    if (!Array.isArray(jsData)) {
      return [];
    }

    let allItems = [...jsData];
    const totalItems = parseInt(data?.js?.total_items || '0', 10);
    const maxPageItems = data?.js?.max_page_items || 14;

    if (totalItems > jsData.length && page === 1) {
      const pagesToFetch = Math.min(Math.ceil(totalItems / maxPageItems), 4);
      const promises = [];
      for (let p = 2; p <= pagesToFetch; p++) {
        promises.push(
          this.requestPortal(
            portalUrl,
            macAddress,
            { type: 'vod', action: 'get_ordered_list', category: (!categoryId || categoryId === 'all') ? '*' : categoryId, p, sortby: 'added' },
            token,
            6000
          ).then(res => res.data?.js?.data || []).catch(() => [])
        );
      }
      const extraPages = await Promise.all(promises);
      for (const pItems of extraPages) {
        allItems = allItems.concat(pItems);
      }
    }

    return allItems.map((item: any, idx: number) => {
      const isSeries = this.isItemSeries(item);
      let seriesCount: number | undefined = undefined;
      if (Array.isArray(item.series)) {
        seriesCount = item.series.length;
      } else if (typeof item.series === 'string' && item.series.includes(',')) {
        seriesCount = item.series.split(',').length;
      }
      const epMatch = (item.name || item.title || '').match(/(\d+)\s*episodes?\s*available/i);
      if (epMatch) {
        seriesCount = parseInt(epMatch[1], 10);
      }

      return {
        id: String(item.id || `vod-${idx + 1}`),
        name: item.name || item.title || `Title ${idx + 1}`,
        number: idx + 1,
        cmd: item.cmd || (item.id ? `/media/${item.id}.mpg` : ''),
        logo: item.screenshot_uri ? (item.screenshot_uri.startsWith('http') ? item.screenshot_uri : `${portalUrl.replace(/\/+$/, '')}/${item.screenshot_uri.replace(/^\/+/, '')}`) : undefined,
        tv_genre_id: String(item.category_id || categoryId),
        cur_playing: item.year || item.genres_str
          ? `${item.year || ''} • ${item.genres_str || ''}`.trim()
          : (isSeries ? 'TV Series' : 'Feature Film'),
        cur_playing_desc: item.description || item.plot || undefined,
        hd: Boolean(item.hd || item.name?.toUpperCase().includes('HD') || item.name?.toUpperCase().includes('4K')),
        is_series: isSeries,
        series_count: seriesCount,
        year: item.year || undefined,
        rating: item.rating_kinopoisk || item.rating_imdb || item.rating || undefined
      };
    });
  }

  /**
   * Get Series Categories (type=series, action=get_categories)
   */
  static async getSeriesCategories(portalUrl: string, macAddress: string, token: string): Promise<StalkerGenre[]> {
    try {
      const { data } = await this.requestPortal(
        portalUrl,
        macAddress,
        {
          type: 'series',
          action: 'get_categories'
        },
        token
      );
      const items = data?.js || data?.data || [];
      if (Array.isArray(items) && items.length > 0) {
        const mapped: StalkerGenre[] = items.map((g: any) => ({
          id: String(g.id || g.category_id || 'all'),
          title: g.title || g.name || 'Category',
          alias: g.alias || String(g.id)
        }));
        return this.deduplicateGenres(mapped, 'All TV Shows');
      }
    } catch {
      // Fallback
    }
    return this.getVodCategories(portalUrl, macAddress, token);
  }

  /**
   * Get Series Items List (type=series, action=get_ordered_list)
   */
  static async getSeriesItems(
    portalUrl: string,
    macAddress: string,
    token: string,
    categoryId: string = '*',
    page: number = 1
  ): Promise<StalkerSeries[]> {
    try {
      const { data } = await this.requestPortal(
        portalUrl,
        macAddress,
        {
          type: 'series',
          action: 'get_ordered_list',
          category: (!categoryId || categoryId === 'all') ? '*' : categoryId,
          p: page,
          sortby: 'added'
        },
        token
      );

      let jsData = data?.js?.data || data?.js || [];
      if (!Array.isArray(jsData) || jsData.length === 0) {
        // Fallback to VOD query for series
        const vodRes = await this.requestPortal(
          portalUrl,
          macAddress,
          {
            type: 'vod',
            action: 'get_ordered_list',
            category: (!categoryId || categoryId === 'all') ? '*' : categoryId,
            p: page,
            sortby: 'added'
          },
          token
        );
        const vodItems = vodRes.data?.js?.data || vodRes.data?.js || [];
        jsData = Array.isArray(vodItems) ? vodItems.filter((i: any) => i.is_series === 1 || i.series || i.has_files === 1) : [];
      }

      if (Array.isArray(jsData)) {
        return jsData.map((item: any, idx: number) => ({
          id: String(item.id || `series-${idx + 1}`),
          name: item.name || item.title || `Series ${idx + 1}`,
          category_id: String(item.category_id || categoryId),
          cover: item.screenshot_uri ? (item.screenshot_uri.startsWith('http') ? item.screenshot_uri : `${portalUrl.replace(/\/+$/, '')}/${item.screenshot_uri.replace(/^\/+/, '')}`) : undefined,
          plot: item.description || item.plot || undefined,
          year: item.year || undefined,
          rating: item.rating_kinopoisk || item.rating_imdb || item.rating || undefined,
          seasons: []
        }));
      }
    } catch (err: any) {
      console.warn('getSeriesItems error:', err.message);
    }
    return [];
  }

  /**
   * Structure Seasons and Episodes from Stalker items
   */
  static structureSeasonsAndEpisodes(items: any[], seriesId: string, portalUrl: string): { seasons: StalkerSeason[] } {
    // Check if the returned items are Season containers (e.g. "Season 6. 2 episodes available")
    const areItemsSeasonContainers = items.some((item: any) => {
      const name = item.name || item.title || '';
      return Boolean(
        name.match(/Season\s*\d+/i) &&
        (name.match(/episodes?\s*available/i) || item.is_season === 1 || item.has_files === 1 || Array.isArray(item.series) || (typeof item.series === 'string' && item.series.length > 0))
      );
    }) || (items.length > 1 && items.every((item: any) => /Season\s*\d+/i.test(item.name || item.title || '')));

    if (areItemsSeasonContainers) {
      const seasons: StalkerSeason[] = items.map((item: any, idx: number) => {
        const name = item.name || item.title || '';
        const seasonMatch = name.match(/Season\s*(\d+)/i);
        const seasonNum = seasonMatch ? parseInt(seasonMatch[1], 10) : (item.season_id ? parseInt(item.season_id, 10) : idx + 1);

        const countMatch = name.match(/(\d+)\s*episodes?\s*available/i);
        let epCount = countMatch ? parseInt(countMatch[1], 10) : 0;

        if (Array.isArray(item.series) && item.series.length > 0) {
          epCount = item.series.length;
        } else if (typeof item.series === 'string' && item.series.trim() !== '') {
          const parts = item.series.split(',').filter(Boolean);
          if (parts.length > 0) epCount = parts.length;
        }
        if (epCount <= 0 && item.series_num) epCount = parseInt(item.series_num, 10);
        if (epCount <= 0) epCount = 1;

        const episodes: StalkerEpisode[] = [];
        for (let epIdx = 1; epIdx <= epCount; epIdx++) {
          const epNum = Array.isArray(item.series) && item.series[epIdx - 1]
            ? Number(item.series[epIdx - 1])
            : epIdx;

          episodes.push({
            id: String(item.id ? `${item.id}-ep${epNum}` : `${seriesId}-s${seasonNum}-e${epNum}`),
            seriesId,
            seasonId: item.id ? String(item.id) : undefined,
            seasonNumber: seasonNum,
            episodeNumber: epNum,
            name: `Episode ${epNum}`,
            cmd: item.cmd || (item.id ? `/media/${item.id}.mpg` : ''),
            duration: item.duration ? parseInt(item.duration, 10) : undefined,
            description: item.description || item.plot || `${name}`,
            screenshot: item.screenshot_uri
              ? (item.screenshot_uri.startsWith('http') ? item.screenshot_uri : `${portalUrl.replace(/\/+$/, '')}/${item.screenshot_uri.replace(/^\/+/, '')}`)
              : undefined
          });
        }

        return {
          seasonNumber: seasonNum,
          name: `Season ${seasonNum}`,
          episodes
        };
      });

      // Sort seasons in ascending order (Season 1, Season 2, ... Season 6)
      return { seasons: seasons.sort((a, b) => a.seasonNumber - b.seasonNumber) };
    }

    // Standard flat episode items grouped into seasons
    const seasonMap = new Map<number, StalkerEpisode[]>();

    items.forEach((item: any, idx: number) => {
      let seasonNum = 1;
      if (item.season_id) {
        seasonNum = parseInt(item.season_id, 10) || 1;
      } else if (item.season_num) {
        seasonNum = parseInt(item.season_num, 10) || 1;
      } else {
        const sMatch = (item.name || item.title || '').match(/S(\d+)E/i);
        if (sMatch) {
          seasonNum = parseInt(sMatch[1], 10);
        } else {
          const seasonWordMatch = (item.name || item.title || '').match(/Season\s*(\d+)/i);
          if (seasonWordMatch) seasonNum = parseInt(seasonWordMatch[1], 10);
        }
      }

      let epNum = idx + 1;
      if (item.episode_num) {
        epNum = parseInt(item.episode_num, 10) || idx + 1;
      } else {
        const match = (item.name || item.title || '').match(/E(\d+)/i);
        if (match) epNum = parseInt(match[1], 10);
      }

      const ep: StalkerEpisode = {
        id: String(item.id || `${seriesId}-s${seasonNum}-e${epNum}`),
        seriesId,
        seasonId: item.season_id ? String(item.season_id) : undefined,
        seasonNumber: seasonNum,
        episodeNumber: epNum,
        name: item.name || item.title || `Episode ${epNum}`,
        cmd: item.cmd || (item.id ? `/media/${item.id}.mpg` : ''),
        duration: item.duration ? parseInt(item.duration, 10) : undefined,
        description: item.description || item.plot || undefined,
        screenshot: item.screenshot_uri ? (item.screenshot_uri.startsWith('http') ? item.screenshot_uri : `${portalUrl.replace(/\/+$/, '')}/${item.screenshot_uri.replace(/^\/+/, '')}`) : undefined
      };

      if (!seasonMap.has(seasonNum)) {
        seasonMap.set(seasonNum, []);
      }
      seasonMap.get(seasonNum)!.push(ep);
    });

    const seasons: StalkerSeason[] = Array.from(seasonMap.entries())
      .sort(([a], [b]) => a - b)
      .map(([num, episodes]) => ({
        seasonNumber: num,
        name: `Season ${num}`,
        episodes: episodes.sort((a, b) => a.episodeNumber - b.episodeNumber)
      }));

    return { seasons };
  }

  /**
   * Get Series Details (Seasons and Episodes)
   */
  static async getSeriesDetails(
    portalUrl: string,
    macAddress: string,
    token: string,
    seriesId: string
  ): Promise<{ seasons: StalkerSeason[] }> {
    try {
      // 1. Fetch season containers or episode list from Ministra VOD/Series
      let rawItems: any[] = [];
      const res = await this.requestPortal(
        portalUrl,
        macAddress,
        {
          type: 'vod',
          action: 'get_ordered_list',
          movie_id: seriesId
        },
        token,
        9000
      );
      rawItems = res.data?.js?.data || res.data?.js || [];
      if (!Array.isArray(rawItems) || rawItems.length === 0) {
        const sRes = await this.requestPortal(
          portalUrl,
          macAddress,
          {
            type: 'series',
            action: 'get_ordered_list',
            movie_id: seriesId
          },
          token,
          9000
        );
        rawItems = sRes.data?.js?.data || sRes.data?.js || [];
      }

      if (Array.isArray(rawItems) && rawItems.length > 0) {
        // Check if rawItems are Season containers (e.g. { season_number: "11", season_name: "18 episodes available", id: "372387" })
        const hasSeasonContainers = rawItems.some((item: any) =>
          item.season_number !== undefined ||
          item.season_name !== undefined ||
          /Season\s*\d+/i.test(item.name || item.title || item.season_name || '')
        );

        if (hasSeasonContainers) {
          // Fetch genuine episodes for each season container in parallel
          const seasonPromises = rawItems.map(async (sItem: any, idx: number) => {
            const seasonNum = sItem.season_number ? parseInt(sItem.season_number, 10) : (idx + 1);
            const seasonId = String(sItem.id || `season-${seasonNum}`);

            try {
              const epRes = await this.requestPortal(
                portalUrl,
                macAddress,
                {
                  type: 'vod',
                  action: 'get_ordered_list',
                  movie_id: seriesId,
                  season_id: seasonId
                },
                token,
                9000
              );
              const epItems = epRes.data?.js?.data || epRes.data?.js || [];
              if (Array.isArray(epItems) && epItems.length > 0) {
                const episodes: StalkerEpisode[] = epItems.map((eItem: any, epIdx: number) => {
                  const epNum = eItem.series_number ? parseInt(eItem.series_number, 10) : (epIdx + 1);
                  const epName = eItem.series_name || eItem.name || eItem.title || `Episode ${epNum}`;
                  return {
                    id: String(eItem.id || `${seriesId}-s${seasonNum}-e${epNum}`),
                    seriesId: String(seriesId),
                    seasonId: seasonId,
                    seasonNumber: seasonNum,
                    episodeNumber: epNum,
                    name: epName,
                    cmd: eItem.cmd || `/media/file_${eItem.id}.mpg`,
                    duration: eItem.duration ? parseInt(eItem.duration, 10) : undefined,
                    description: eItem.description || eItem.plot || undefined,
                    screenshot: eItem.screenshot_uri
                      ? (eItem.screenshot_uri.startsWith('http') ? eItem.screenshot_uri : `${portalUrl.replace(/\/+$/, '')}/${eItem.screenshot_uri.replace(/^\/+/, '')}`)
                      : undefined
                  };
                });
                return {
                  seasonNumber: seasonNum,
                  name: `Season ${seasonNum}`,
                  episodes: episodes.sort((a, b) => a.episodeNumber - b.episodeNumber)
                };
              }
            } catch {
              // fallback
            }
            return null;
          });

          const resolvedSeasons = (await Promise.all(seasonPromises)).filter(Boolean) as StalkerSeason[];
          if (resolvedSeasons.length > 0) {
            return { seasons: resolvedSeasons.sort((a, b) => a.seasonNumber - b.seasonNumber) };
          }
        }

        // Flat episodes or structureSeasonsAndEpisodes fallback
        return this.structureSeasonsAndEpisodes(rawItems, seriesId, portalUrl);
      }
    } catch (err: any) {
      console.warn('getSeriesDetails error:', err.message);
    }
    return { seasons: [] };
  }

  /**
   * Create Link / Resolve Playable Stream URL (action=create_link across itv/vod/stb candidate engines)
   */
  static async createLink(
    portalUrl: string,
    macAddress: string,
    token: string,
    cmd: string,
    mediaType?: 'itv' | 'vod' | 'series',
    seriesId?: string,
    seasonId?: string,
    episodeId?: string,
    episodeNumber?: number | string
  ): Promise<string> {
    if (!cmd) {
      if (episodeId) cmd = `/media/file_${episodeId}.mpg`;
      else if (seriesId) cmd = `/media/${seriesId}.mpg`;
      else throw new Error('Missing command to resolve stream link');
    }

    if (cmd.startsWith('http://') || cmd.startsWith('https://')) {
      return cmd;
    }

    const cleanCmd = cmd.replace(/^ffmpeg\s+/, '').replace(/^auto\s+/, '').trim();
    if (cleanCmd.startsWith('http://') || cleanCmd.startsWith('https://')) {
      return cleanCmd;
    }

    const isVod =
      mediaType === 'vod' ||
      mediaType === 'series' ||
      cleanCmd.includes('/media/') ||
      cleanCmd.includes('mpg') ||
      Boolean(episodeId) ||
      episodeNumber !== undefined;

    const tryRequest = async (t: string, command: string, seriesNum?: string | number): Promise<string | null> => {
      try {
        const payload: Record<string, any> = {
          type: t,
          action: 'create_link',
          cmd: command
        };
        if (seriesNum !== undefined && seriesNum !== null && String(seriesNum).trim() !== '') {
          payload.series = String(seriesNum);
        }

        const { data } = await this.requestPortal(portalUrl, macAddress, payload, token, 8000);
        let raw = '';
        if (typeof data?.js === 'string') {
          raw = data.js;
        } else if (data?.js && typeof data.js === 'object') {
          raw = data.js.cmd || data.js.url || '';
          if (!raw && Array.isArray(data.js) && data.js.length > 0) {
            raw = data.js[0].cmd || data.js[0].url || (typeof data.js[0] === 'string' ? data.js[0] : '');
          }
        } else if (data?.cmd) {
          raw = data.cmd;
        } else if (data?.url) {
          raw = data.url;
        }

        if (raw) {
          const streamUrl = String(raw).replace(/^ffmpeg\s+/, '').replace(/^auto\s+/, '').trim();
          if (streamUrl.startsWith('http://') || streamUrl.startsWith('https://')) {
            return streamUrl;
          }
        }
      } catch (err: any) {
        console.warn(`create_link attempt (${t}, ${command}) warning:`, err.message);
      }
      return null;
    };

    // 1. FOR VOD & TV SERIES: Resolve exact media_files file_id and call create_link with /media/file_${file_id}.mpg
    if (isVod) {
      // A. If command already has /media/file_XXXX.mpg
      const fileMatch = cleanCmd.match(/file_(\d+)/);
      if (fileMatch) {
        const fileId = fileMatch[1];
        const link = await tryRequest('vod', `/media/file_${fileId}.mpg`);
        if (link) return link;
        const autoLink = await tryRequest('vod', `auto /media/file_${fileId}.mpg`);
        if (autoLink) return autoLink;
      }

      // B. If it's a TV Series Episode: query get_ordered_list to find the episode's actual file_id
      if (episodeId || (seriesId && (seasonId || episodeNumber !== undefined))) {
        try {
          const epLookupPayload: Record<string, any> = {
            type: 'vod',
            action: 'get_ordered_list',
            movie_id: seriesId || episodeId
          };
          if (seasonId) epLookupPayload.season_id = seasonId;
          if (episodeId) epLookupPayload.episode_id = episodeId;

          const epFilesRes = await this.requestPortal(portalUrl, macAddress, epLookupPayload, token, 8000);
          const epFiles = epFilesRes.data?.js?.data || epFilesRes.data?.js || [];
          if (Array.isArray(epFiles) && epFiles.length > 0) {
            const fileItem = epFiles[0];
            if (fileItem.id) {
              const fileLink = await tryRequest('vod', `/media/file_${fileItem.id}.mpg`);
              if (fileLink) return fileLink;
            }
            if (fileItem.cmd && (fileItem.cmd.startsWith('http://') || fileItem.cmd.startsWith('https://'))) {
              return fileItem.cmd;
            }
            if (fileItem.url && (fileItem.url.startsWith('http://') || fileItem.url.startsWith('https://'))) {
              return fileItem.url;
            }
          }
        } catch (err: any) {
          console.warn('VOD episode file lookup warning:', err.message);
        }
      }

      // C. If it's a Movie (or series without specific episode resolved):
      const idMatch = cleanCmd.match(/(\d+)/);
      const mediaId = idMatch ? idMatch[1] : (seriesId || '');
      if (mediaId) {
        try {
          const filesRes = await this.requestPortal(
            portalUrl,
            macAddress,
            { type: 'vod', action: 'get_ordered_list', movie_id: mediaId },
            token,
            8000
          );
          const filesData = filesRes.data?.js?.data || filesRes.data?.js || [];
          if (Array.isArray(filesData) && filesData.length > 0) {
            const firstItem = filesData[0];
            if (firstItem.id) {
              const fileLink = await tryRequest('vod', `/media/file_${firstItem.id}.mpg`);
              if (fileLink) return fileLink;
            }
            if (firstItem.cmd && (firstItem.cmd.startsWith('http://') || firstItem.cmd.startsWith('https://'))) {
              return firstItem.cmd;
            }
            if (firstItem.url && (firstItem.url.startsWith('http://') || firstItem.url.startsWith('https://'))) {
              return firstItem.url;
            }
          }
        } catch (err: any) {
          console.warn('VOD movie file lookup warning:', err.message);
        }
      }
    }

    // 2. Candidate engines fallback (for Live TV channels, or direct commands)
    const candidateTypes = isVod ? ['vod', 'itv', 'stb'] : ['itv', 'vod', 'stb'];
    for (const t of candidateTypes) {
      const link = await tryRequest(t, cleanCmd, episodeNumber);
      if (link) return link;
    }

    const autoCmd = cleanCmd.startsWith('auto ') ? cleanCmd : `auto ${cleanCmd}`;
    for (const t of candidateTypes) {
      const link = await tryRequest(t, autoCmd, episodeNumber);
      if (link) return link;
    }

    throw new Error(`Could not resolve stream URL for command: ${cmd}`);
  }

  /**
   * Live Connection Diagnostics
   */
  static async testConnection(
    portalUrl: string,
    macAddress: string,
    hw?: {
      serialNumber?: string;
      deviceId?: string;
      deviceId2?: string;
      signature?: string;
      hwVersion?: string;
      stbType?: string;
      sendHwInfo?: boolean;
    }
  ): Promise<ConnectionDiagnostic> {
    const start = Date.now();
    try {
      // 1. Handshake
      const { token, endpoint } = await this.handshake(portalUrl, macAddress, hw);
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
        profile = await this.getProfile(portalUrl, macAddress, token, hw);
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

      const msgLower = (profile?.msg || '').toLowerCase();
      const isAuthPending = profile?.status === 2 || msgLower.includes('auth');
      const isDenied =
        msgLower.includes('denied') ||
        msgLower.includes('not supported') ||
        msgLower.includes('conflict') ||
        msgLower.includes('mismatch') ||
        msgLower.includes('verification') ||
        msgLower.includes('blocked');
      const isValid = !isAuthPending && !isDenied && profile?.active !== false;

      let statusDescription = 'Authenticated & Active';
      let message = 'Successfully established connection and handshake with Stalker portal.';

      if (isAuthPending) {
        statusDescription = 'MAC Pending Activation';
        message = `Handshake accepted! Session token granted, but MAC ${macAddress} is pending activation in your provider's system.`;
      } else if (isDenied) {
        statusDescription = 'Access Denied';
        message = profile?.msg || 'The portal rejected this MAC address or device configuration.';
      }

      return {
        success: !isDenied,
        pingMs,
        token: token ? `${token.substring(0, 10)}...` : undefined,
        accountValid: isValid,
        accountStatus: statusDescription,
        expiryDate: profile?.expire_date || (isValid ? 'Active Subscription' : 'Pending'),
        genreCount: genres.length,
        portalName: profile?.name || 'Stalker / Ministra MAG Portal',
        message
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

  static getDemoMovies(): StalkerChannel[] {
    return MOCK_MOVIES;
  }

  static getDemoSeriesCategories(): StalkerGenre[] {
    return MOCK_SERIES_CATEGORIES;
  }

  static getDemoSeries(): StalkerSeries[] {
    return MOCK_SERIES;
  }
}
