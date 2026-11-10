import {
  PortalProfile,
  StalkerGenre,
  StalkerChannel,
  StalkerEPGProgram,
  ConnectionDiagnostic
} from '../types';
import {
  CLIENT_MOCK_CHANNELS,
  CLIENT_MOCK_GENRES,
  getClientMockEPG
} from './clientMockData';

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
        expiryDate: 'Unlimited (Aura Demo Node)',
        genreCount: CLIENT_MOCK_GENRES.length,
        channelCount: CLIENT_MOCK_CHANNELS.length,
        portalName: 'Aura Cloud Showcase Gateway',
        message: 'Handshake accepted. Stalker protocol pipeline verified.'
      };
    }

    try {
      const res = await fetch('/api/stalker/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          portalUrl: profile.portalUrl,
          macAddress: profile.macAddress,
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

  static async handshake(profile: PortalProfile): Promise<{ token: string; isDemo?: boolean }> {
    const isDemo = profile.isDemo || !profile.portalUrl || profile.portalUrl.includes('demo');

    if (isDemo) {
      return { token: 'demo_session_token_' + Date.now(), isDemo: true };
    }

    try {
      const res = await fetch('/api/stalker/handshake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          portalUrl: profile.portalUrl,
          macAddress: profile.macAddress,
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
      const res = await fetch('/api/stalker/genres', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          portalUrl: profile.portalUrl,
          macAddress: profile.macAddress,
          token,
          isDemo: false
        })
      });

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      return (data.genres && data.genres.length > 0) ? data.genres : CLIENT_MOCK_GENRES;
    } catch (err: any) {
      console.warn('Falling back to local genres:', err.message);
      return CLIENT_MOCK_GENRES;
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
      const res = await fetch('/api/stalker/channels', {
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

      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      return (data.channels && data.channels.length > 0) ? data.channels : CLIENT_MOCK_CHANNELS;
    } catch (err: any) {
      console.warn('Falling back to local channel list:', err.message);
      return CLIENT_MOCK_CHANNELS;
    }
  }

  static async createStreamLink(profile: PortalProfile, token: string, cmd: string): Promise<string> {
    const isDemo = profile.isDemo || !profile.portalUrl || profile.portalUrl.includes('demo') || (cmd && cmd.startsWith('ffmpeg https://'));

    if (isDemo && cmd) {
      let stream = cmd.replace(/^ffmpeg\s+/, '').replace(/^auto\s+/, '').trim();
      return stream;
    }

    try {
      const res = await fetch('/api/stalker/create-link', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          portalUrl: profile.portalUrl,
          macAddress: profile.macAddress,
          token,
          cmd,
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
      const res = await fetch('/api/stalker/epg', {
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
}
