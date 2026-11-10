import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  PortalProfile,
  StalkerGenre,
  StalkerChannel,
  StalkerEPGProgram
} from '../types';
import { StalkerApi } from '../services/api';
import { db, initDatabase, DEFAULT_DEMO_PROFILE } from '../services/db';

export function useStalker() {
  const [profiles, setProfiles] = useState<PortalProfile[]>([]);
  const [activeProfile, setActiveProfile] = useState<PortalProfile>(DEFAULT_DEMO_PROFILE);
  const [token, setToken] = useState<string>('');
  const [genres, setGenres] = useState<StalkerGenre[]>([]);
  const [selectedGenreId, setSelectedGenreId] = useState<string>('all');
  const [channels, setChannels] = useState<StalkerChannel[]>([]);
  const [currentChannel, setCurrentChannel] = useState<StalkerChannel | null>(null);
  const [currentStreamUrl, setCurrentStreamUrl] = useState<string | null>(null);
  const [currentEPG, setCurrentEPG] = useState<StalkerEPGProgram[]>([]);
  
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [viewFilter, setViewFilter] = useState<'all' | 'favorites' | 'recent'>('all');
  const [recentChannels, setRecentChannels] = useState<StalkerChannel[]>([]);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isResolvingStream, setIsResolvingStream] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  // Initialize DB and load profiles
  useEffect(() => {
    async function init() {
      try {
        const active = await initDatabase();
        const all = await db.profiles.toArray();
        setProfiles(all);
        setActiveProfile(active);
      } catch (err: any) {
        console.error('Failed to init database', err);
        setProfiles([DEFAULT_DEMO_PROFILE]);
        setActiveProfile(DEFAULT_DEMO_PROFILE);
      }
    }
    init();
  }, []);

  // Connect to active profile
  const connectToPortal = useCallback(async (profile: PortalProfile) => {
    setIsLoading(true);
    setError(null);
    try {
      // 1. Handshake
      const hs = await StalkerApi.handshake(profile);
      const sessionToken = hs.token;
      setToken(sessionToken);

      // 2. Fetch Genres
      const fetchedGenres = await StalkerApi.getGenres(profile, sessionToken);
      setGenres(fetchedGenres);

      // 3. Fetch Initial Channels
      const fetchedChannels = await StalkerApi.getChannels(profile, sessionToken, 'all');
      setChannels(fetchedChannels);

      // Auto-select first channel if none selected
      if (fetchedChannels.length > 0) {
        selectChannel(fetchedChannels[0], profile, sessionToken);
      }
    } catch (err: any) {
      console.error('Portal connection failed:', err);
      setError(err.message || 'Failed connecting to portal');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeProfile) {
      connectToPortal(activeProfile);
    }
  }, [activeProfile, connectToPortal]);

  // Select channel and resolve stream
  const selectChannel = useCallback(async (
    channel: StalkerChannel,
    profOverride?: PortalProfile,
    tokOverride?: string
  ) => {
    const prof = profOverride || activeProfile;
    const tok = tokOverride || token;

    setCurrentChannel(channel);
    setIsResolvingStream(true);

    try {
      // If channel already has direct stream_url, use it
      let resolved = channel.stream_url;
      if (!resolved && channel.cmd) {
        resolved = await StalkerApi.createStreamLink(prof, tok, channel.cmd);
      } else if (resolved && resolved.startsWith('http://') && !resolved.startsWith('http://localhost') && !resolved.startsWith('http://127.0.0.1')) {
        // Wrap unencrypted http:// streams with stream proxy to bypass browser mixed-content restrictions
        resolved = `/api/stream-proxy?url=${encodeURIComponent(resolved)}&mac=${encodeURIComponent(prof.macAddress)}`;
      }

      setCurrentStreamUrl(resolved || null);

      // Fetch EPG for channel
      try {
        const epgData = await StalkerApi.getEPG(channel.id);
        setCurrentEPG(epgData);
      } catch {
        setCurrentEPG([]);
      }

      // Add to recent channels
      setRecentChannels(prev => {
        const filtered = prev.filter(c => c.id !== channel.id);
        return [channel, ...filtered].slice(0, 30);
      });

      // Update Dexie history
      try {
        await db.history.add({
          channelId: channel.id,
          profileId: prof.id,
          watchedAt: Date.now(),
          channel
        });
      } catch {
        // ignore
      }
    } catch (err: any) {
      console.error('Failed to resolve channel stream:', err);
      // Fallback: if resolution failed, keep trying or fallback to demo
      if (channel.stream_url) {
        setCurrentStreamUrl(channel.stream_url);
      }
    } finally {
      setIsResolvingStream(false);
    }
  }, [activeProfile, token]);

  // Channel Next / Prev
  const nextChannel = useCallback(() => {
    if (!channels.length || !currentChannel) return;
    const idx = channels.findIndex(c => c.id === currentChannel.id);
    const nextIdx = (idx + 1) % channels.length;
    selectChannel(channels[nextIdx]);
  }, [channels, currentChannel, selectChannel]);

  const prevChannel = useCallback(() => {
    if (!channels.length || !currentChannel) return;
    const idx = channels.findIndex(c => c.id === currentChannel.id);
    const prevIdx = (idx - 1 + channels.length) % channels.length;
    selectChannel(channels[prevIdx]);
  }, [channels, currentChannel, selectChannel]);

  // Switch Active Profile
  const switchProfile = useCallback(async (profile: PortalProfile) => {
    await db.profiles.toCollection().modify({ isActive: false });
    await db.profiles.update(profile.id, { isActive: true });
    const updated = { ...profile, isActive: true };
    setActiveProfile(updated);
    setProfiles(prev => prev.map(p => ({ ...p, isActive: p.id === profile.id })));
  }, []);

  // Save / Update Profile
  const saveProfile = useCallback(async (profile: PortalProfile) => {
    const exists = await db.profiles.get(profile.id);
    if (exists) {
      await db.profiles.update(profile.id, profile);
    } else {
      await db.profiles.add(profile);
    }
    const all = await db.profiles.toArray();
    setProfiles(all);
    await switchProfile(profile);
  }, [switchProfile]);

  // Delete Profile
  const deleteProfile = useCallback(async (profileId: string) => {
    if (profiles.length <= 1) return; // Prevent deleting the last profile
    await db.profiles.delete(profileId);
    const remaining = await db.profiles.toArray();
    setProfiles(remaining);
    if (activeProfile.id === profileId && remaining.length > 0) {
      await switchProfile(remaining[0]);
    }
  }, [profiles.length, activeProfile.id, switchProfile]);

  // Filtered Channels
  const filteredChannels = useMemo(() => {
    let result = channels;

    // Genre filter
    if (selectedGenreId !== 'all') {
      result = result.filter(c => c.tv_genre_id === selectedGenreId);
    }

    // Search query filter
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(c =>
        c.name.toLowerCase().includes(q) ||
        String(c.number).includes(q) ||
        (c.cur_playing && c.cur_playing.toLowerCase().includes(q))
      );
    }

    return result;
  }, [channels, selectedGenreId, searchQuery]);

  return {
    profiles,
    activeProfile,
    token,
    genres,
    selectedGenreId,
    setSelectedGenreId,
    channels,
    filteredChannels,
    currentChannel,
    currentStreamUrl,
    currentEPG,
    searchQuery,
    setSearchQuery,
    viewFilter,
    setViewFilter,
    recentChannels,
    isLoading,
    isResolvingStream,
    error,
    selectChannel,
    nextChannel,
    prevChannel,
    switchProfile,
    saveProfile,
    deleteProfile,
    reconnect: () => connectToPortal(activeProfile)
  };
}
