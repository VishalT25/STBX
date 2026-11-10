import {
  PortalProfile,
  StalkerGenre,
  StalkerChannel,
  StalkerEPGProgram,
  ConnectionDiagnostic
} from '../types';

export class StalkerApi {
  static async testConnection(profile: Partial<PortalProfile>): Promise<ConnectionDiagnostic> {
    const res = await fetch('/api/stalker/test-connection', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        portalUrl: profile.portalUrl,
        macAddress: profile.macAddress,
        isDemo: profile.isDemo
      })
    });
    if (!res.ok) {
      throw new Error(`Diagnostic failed with HTTP ${res.status}`);
    }
    return res.json();
  }

  static async handshake(profile: PortalProfile): Promise<{ token: string; isDemo?: boolean }> {
    const res = await fetch('/api/stalker/handshake', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        portalUrl: profile.portalUrl,
        macAddress: profile.macAddress,
        isDemo: profile.isDemo
      })
    });
    if (!res.ok) {
      throw new Error(`Handshake failed with HTTP ${res.status}`);
    }
    return res.json();
  }

  static async getGenres(profile: PortalProfile, token: string): Promise<StalkerGenre[]> {
    const res = await fetch('/api/stalker/genres', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        portalUrl: profile.portalUrl,
        macAddress: profile.macAddress,
        token,
        isDemo: profile.isDemo
      })
    });
    const data = await res.json();
    return data.genres || [];
  }

  static async getChannels(profile: PortalProfile, token: string, genreId?: string): Promise<StalkerChannel[]> {
    const res = await fetch('/api/stalker/channels', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        portalUrl: profile.portalUrl,
        macAddress: profile.macAddress,
        token,
        genreId,
        isDemo: profile.isDemo
      })
    });
    const data = await res.json();
    return data.channels || [];
  }

  static async createStreamLink(profile: PortalProfile, token: string, cmd: string): Promise<string> {
    const res = await fetch('/api/stalker/create-link', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        portalUrl: profile.portalUrl,
        macAddress: profile.macAddress,
        token,
        cmd,
        isDemo: profile.isDemo
      })
    });
    const data = await res.json();
    if (!data.streamUrl) {
      throw new Error(data.error || 'Failed to create stream link');
    }

    // Format stream URL through our local proxy if it's a remote HTTP stream
    // or return directly if it's already an absolute safe HTTPS URL
    const stream = data.streamUrl;
    if (stream.startsWith('http://') || stream.includes('.m3u8')) {
      return `/api/stream-proxy?url=${encodeURIComponent(stream)}&mac=${encodeURIComponent(profile.macAddress)}`;
    }
    return stream;
  }

  static async getEPG(channelId: string): Promise<StalkerEPGProgram[]> {
    const res = await fetch('/api/stalker/epg', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ channelId })
    });
    const data = await res.json();
    return data.epg || [];
  }
}
