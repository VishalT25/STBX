import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  PortalProfile,
  StalkerGenre,
  StalkerChannel,
  StalkerEPGProgram,
  MediaType,
  StalkerSeries,
  StalkerSeason,
  StalkerEpisode
} from '../types';
import { StalkerApi } from '../services/api';
import { db, initDatabase, DEFAULT_DEMO_PROFILE } from '../services/db';
import { CLIENT_MOCK_SERIES } from '../services/clientMockData';

export function useStalker() {
  const [profiles, setProfiles] = useState<PortalProfile[]>([]);
  const [activeProfile, setActiveProfile] = useState<PortalProfile>(DEFAULT_DEMO_PROFILE);
  const [token, setToken] = useState<string>('');
  const [mediaType, setMediaType] = useState<MediaType>('live');
  const [genres, setGenres] = useState<StalkerGenre[]>([]);
  const [selectedGenreId, setSelectedGenreId] = useState<string>('all');
  const [channels, setChannels] = useState<StalkerChannel[]>([]);
  const [seriesList, setSeriesList] = useState<StalkerSeries[]>([]);
  const [selectedSeries, setSelectedSeries] = useState<StalkerSeries | null>(null);
  const [activeSeries, setActiveSeries] = useState<StalkerSeries | null>(null);
  const [activeSeasons, setActiveSeasons] = useState<StalkerSeason[]>([]);
  const [currentEpisode, setCurrentEpisode] = useState<StalkerEpisode | null>(null);
  const [currentChannel, setCurrentChannel] = useState<StalkerChannel | null>(null);
  const [currentStreamUrl, setCurrentStreamUrl] = useState<string | null>(null);
  const [currentEPG, setCurrentEPG] = useState<StalkerEPGProgram[]>([]);
  
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [searchResults, setSearchResults] = useState<StalkerChannel[] | null>(null);
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [viewFilter, setViewFilter] = useState<'all' | 'favorites' | 'recent'>('all');
  const [recentChannels, setRecentChannels] = useState<StalkerChannel[]>([]);

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isResolvingStream, setIsResolvingStream] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [isDbReady, setIsDbReady] = useState<boolean>(false);
  const lanProxyBaseRef = useRef<string>('');
  const allChannelsCacheRef = useRef<Map<string, StalkerChannel>>(new Map());
  const [allChannelsList, setAllChannelsList] = useState<StalkerChannel[]>([]);
  const lastLiveChannelRef = useRef<StalkerChannel | null>(null);
  const mediaTypeRef = useRef<MediaType>('live');
  const switchRequestIdRef = useRef<number>(0);

  const updateChannelCache = useCallback((newChannels: StalkerChannel[]) => {
    if (!newChannels || newChannels.length === 0) return;
    let changed = false;
    for (const c of newChannels) {
      if (!allChannelsCacheRef.current.has(c.id)) {
        allChannelsCacheRef.current.set(c.id, c);
        changed = true;
      }
    }
    if (changed) {
      setAllChannelsList(Array.from(allChannelsCacheRef.current.values()));
    }
  }, []);

  const getStreamProxyUrl = useCallback((rawUrl: string, mac: string): string => {
    if (!rawUrl) return '';
    if (!rawUrl.startsWith('http://') && !rawUrl.startsWith('https://')) return rawUrl;
    if (rawUrl.includes('/api/stream-proxy')) return rawUrl;

    const isTauriProd =
      typeof window !== 'undefined' &&
      (window.location.protocol === 'tauri:' ||
        window.location.protocol === 'file:' ||
        window.location.hostname === 'tauri.localhost' ||
        window.location.hostname.endsWith('.tauri.localhost'));
    const base = isTauriProd ? 'http://127.0.0.1:3001/api/stream-proxy' : '/api/stream-proxy';
    return `${base}?url=${encodeURIComponent(rawUrl)}&mac=${encodeURIComponent(mac)}`;
  }, []);

  // Initialize DB and load profiles
  useEffect(() => {
    async function init() {
      try {
        const active = await initDatabase();
        const all = await db.profiles.toArray();
        setProfiles(all);
        setActiveProfile(active);

        // Fetch LAN network info for AirPlay & remote streaming targets
        const netInfo = await StalkerApi.getNetworkInfo();
        if (netInfo?.proxyBase) {
          lanProxyBaseRef.current = netInfo.proxyBase;
        }
      } catch (err: any) {
        console.error('Failed to init database', err);
        setProfiles([DEFAULT_DEMO_PROFILE]);
        setActiveProfile(DEFAULT_DEMO_PROFILE);
      } finally {
        setIsDbReady(true);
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
      if (fetchedGenres && fetchedGenres.length > 0) {
        setGenres(fetchedGenres);
      }

      // 3. Fetch Initial Channels
      let fetchedChannels = await StalkerApi.getChannels(profile, sessionToken, 'all');
      if ((!fetchedChannels || fetchedChannels.length === 0) && fetchedGenres && fetchedGenres.length > 1) {
        // Fallback to first active category if 'all' is large
        fetchedChannels = await StalkerApi.getChannels(profile, sessionToken, fetchedGenres[1].id);
      }
      if (fetchedChannels && fetchedChannels.length > 0) {
        setChannels(fetchedChannels);
        updateChannelCache(fetchedChannels);
        lastLiveChannelRef.current = fetchedChannels[0];
        selectChannel(fetchedChannels[0], profile, sessionToken, { mediaType: 'live' });
      }

      // Prefetch full channels catalog in background so search instantly finds all channels across genres
      if (!profile.isDemo) {
        StalkerApi.getChannels(profile, sessionToken, 'all')
          .then(all => {
            if (all && all.length > 0) updateChannelCache(all);
          })
          .catch(() => {});
      }
    } catch (err: any) {
      console.error('Portal connection failed:', err);
      setError(err.message || 'Failed connecting to portal');
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isDbReady && activeProfile) {
      connectToPortal(activeProfile);
    }
  }, [isDbReady, activeProfile, connectToPortal]);

  // Select channel and resolve stream
  const selectChannel = useCallback(async (
    channel: StalkerChannel,
    profOverride?: PortalProfile,
    tokOverride?: string,
    options?: { mediaType?: 'live' | 'vod' }
  ) => {
    const prof = profOverride || activeProfile;
    const tok = tokOverride || token;

    // Accurately determine whether this is a VOD movie or Live TV channel
    const explicitType = options?.mediaType;
    const isVodMedia = explicitType
      ? explicitType === 'vod'
      : (
          mediaTypeRef.current === 'vod' ||
          Boolean(channel.tv_genre_id?.startsWith('vod')) ||
          Boolean(channel.cmd?.includes('/media/')) ||
          Boolean(channel.year)
        );

    // If it's a live TV channel, record it as the last watched live channel
    if (!isVodMedia) {
      lastLiveChannelRef.current = channel;
    }

    setCurrentChannel(channel);
    setCurrentEpisode(null);
    setActiveSeries(null);
    setActiveSeasons([]);
    setIsResolvingStream(true);
    setCurrentStreamUrl(null);

    // If search was active, clear search so the user lands seamlessly
    if (searchQuery.trim()) {
      setSearchQuery('');
      setSearchResults(null);
    }

    try {
      let resolved = channel.stream_url;
      // Live channels must NEVER use /media/...mpg (which looks up VOD movies)
      const cmdToResolve = channel.cmd || (isVodMedia ? `/media/${channel.id}.mpg` : channel.id);
      if (!resolved && cmdToResolve) {
        resolved = await StalkerApi.createStreamLink(prof, tok, cmdToResolve, {
          mediaType: isVodMedia ? 'vod' : 'live'
        });
      }
      
      // Route unencrypted http:// streams through local stream proxy
      if (resolved) {
        resolved = getStreamProxyUrl(resolved, prof.macAddress);
      }

      setCurrentStreamUrl(resolved || null);

      // Fetch EPG for channel (only for live TV)
      if (!isVodMedia) {
        try {
          const epgData = await StalkerApi.getEPG(channel.id);
          setCurrentEPG(epgData);
        } catch {
          setCurrentEPG([]);
        }
      } else {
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
      if (channel.stream_url) {
        setCurrentStreamUrl(channel.stream_url);
      }
    } finally {
      setIsResolvingStream(false);
    }
  }, [activeProfile, token, searchQuery, getStreamProxyUrl]);

  // Select Episode in TV Series
  const selectEpisode = useCallback(async (
    episode: StalkerEpisode,
    seriesTitle?: string,
    seriesObj?: StalkerSeries,
    seasonsList?: StalkerSeason[]
  ) => {
    const prof = activeProfile;
    const tok = token;

    if (seriesObj) setActiveSeries(seriesObj);
    if (seasonsList && seasonsList.length > 0) setActiveSeasons(seasonsList);

    const pseudoChannel: StalkerChannel = {
      id: episode.id,
      name: seriesTitle ? `${seriesTitle} • S${episode.seasonNumber}E${episode.episodeNumber} - ${episode.name}` : `S${episode.seasonNumber}E${episode.episodeNumber} - ${episode.name}`,
      number: episode.episodeNumber,
      cmd: episode.cmd || `/media/${episode.id}.mpg`,
      logo: episode.screenshot || seriesObj?.cover,
      tv_genre_id: 'series',
      cur_playing: episode.name,
      cur_playing_desc: episode.description || seriesObj?.plot,
      hd: true,
      is_series: true
    };

    setCurrentChannel(pseudoChannel);
    setCurrentEpisode(episode);
    setIsResolvingStream(true);
    setCurrentStreamUrl(null);

    try {
      let resolved = episode.streamUrl;
      const targetSeriesId = episode.seriesId || episode.seasonId;
      const episodeCmd = episode.cmd || (episode.id ? `/media/file_${episode.id}.mpg` : (targetSeriesId ? `/media/${targetSeriesId}.mpg` : ''));
      if (!resolved && episodeCmd) {
        resolved = await StalkerApi.createStreamLink(prof, tok, episodeCmd, {
          mediaType: 'vod',
          seriesId: targetSeriesId,
          seasonId: episode.seasonId,
          episodeId: episode.id,
          episodeNumber: episode.episodeNumber
        });
      }

      if (resolved) {
        resolved = getStreamProxyUrl(resolved, prof.macAddress);
      }

      setCurrentStreamUrl(resolved || null);
    } catch (err: any) {
      console.error('Failed to resolve episode stream:', err);
      if (episode.streamUrl) {
        setCurrentStreamUrl(episode.streamUrl);
      }
    } finally {
      setIsResolvingStream(false);
    }
  }, [activeProfile, token]);

  // Select Genre / Category with dynamic server fetch
  const selectGenre = useCallback(async (genreId: string) => {
    setSelectedGenreId(genreId);
    const activeType = mediaTypeRef.current;
    if (activeProfile.isDemo) {
      if (activeType === 'series') {
        const all = CLIENT_MOCK_SERIES;
        setSeriesList((!genreId || genreId === 'all' || genreId === '*') ? all : all.filter(s => s.category_id === genreId));
      }
      return;
    }

    setIsLoading(true);
    try {
      if (activeType === 'live') {
        const list = await StalkerApi.getChannels(activeProfile, token, genreId);
        if (mediaTypeRef.current !== 'live') return;
        if (list && list.length > 0) {
          setChannels(list);
          updateChannelCache(list);
          if (!currentChannel || !list.some(c => c.id === currentChannel.id)) {
            selectChannel(list[0], activeProfile, token, { mediaType: 'live' });
          }
        }
      } else if (activeType === 'vod') {
        const list = await StalkerApi.getVodItems(activeProfile, token, genreId);
        if (mediaTypeRef.current !== 'vod') return;
        setChannels(list || []);
        if (list && list.length > 0) {
          updateChannelCache(list);
        }
        // Do NOT auto-play any movie when browsing categories!
      } else {
        const list = await StalkerApi.getSeriesItems(activeProfile, token, genreId);
        if (mediaTypeRef.current !== 'series') return;
        setSeriesList(list || []);
      }
    } catch (err: any) {
      console.error('Failed loading genre items:', err);
    } finally {
      if (mediaTypeRef.current === activeType) {
        setIsLoading(false);
      }
    }
  }, [activeProfile, token, currentChannel, selectChannel, updateChannelCache]);

  // Switch between LIVE TV, MOVIES / VOD, and TV SERIES
  const switchMediaType = useCallback(async (type: MediaType) => {
    const reqId = ++switchRequestIdRef.current;
    mediaTypeRef.current = type;
    setMediaType(type);
    const initialGenre = type === 'live' ? 'all' : '*';
    setSelectedGenreId(initialGenre);
    setIsLoading(true);

    try {
      if (type === 'live') {
        const fetchedGenres = await StalkerApi.getGenres(activeProfile, token);
        if (switchRequestIdRef.current !== reqId) return;
        setGenres(fetchedGenres || []);

        const fetchedChannels = await StalkerApi.getChannels(activeProfile, token, 'all');
        if (switchRequestIdRef.current !== reqId) return;
        setChannels(fetchedChannels || []);

        if (fetchedChannels && fetchedChannels.length > 0) {
          updateChannelCache(fetchedChannels);

          // Restore last played live channel if still valid in active profile, otherwise tune first channel
          const targetLive = (lastLiveChannelRef.current && fetchedChannels.some(c => c.id === lastLiveChannelRef.current?.id))
            ? lastLiveChannelRef.current
            : fetchedChannels[0];

          selectChannel(targetLive, activeProfile, token, { mediaType: 'live' });
        }
      } else if (type === 'vod') {
        const fetchedVodCats = await StalkerApi.getVodCategories(activeProfile, token);
        if (switchRequestIdRef.current !== reqId) return;
        setGenres(fetchedVodCats || []);

        const fetchedMovies = await StalkerApi.getVodItems(activeProfile, token, '*');
        if (switchRequestIdRef.current !== reqId) return;
        setChannels(fetchedMovies || []);
        if (fetchedMovies && fetchedMovies.length > 0) {
          updateChannelCache(fetchedMovies);
        }

        // Clean up series shelves when switching to movies
        setCurrentEpisode(null);
        setActiveSeries(null);
        setActiveSeasons([]);
        // DO NOT auto-play any movie! The user is browsing the catalog.
      } else {
        const fetchedSeriesCats = await StalkerApi.getSeriesCategories(activeProfile, token);
        if (switchRequestIdRef.current !== reqId) return;
        setGenres(fetchedSeriesCats || []);

        const fetchedSeries = await StalkerApi.getSeriesItems(activeProfile, token, '*');
        if (switchRequestIdRef.current !== reqId) return;
        setSeriesList(fetchedSeries || []);
        setChannels([]);
      }
    } catch (err: any) {
      console.error('Failed switching media mode:', err);
    } finally {
      if (switchRequestIdRef.current === reqId) {
        setIsLoading(false);
      }
    }
  }, [activeProfile, token, selectChannel, updateChannelCache]);

  // Channel / Episode Next & Prev
  const nextChannel = useCallback(() => {
    // 1. If watching a TV series with active seasons, advance to the next episode
    if (currentEpisode && activeSeasons.length > 0) {
      const curSeasonIdx = activeSeasons.findIndex(s => s.seasonNumber === currentEpisode.seasonNumber);
      const curSeason = curSeasonIdx >= 0 ? activeSeasons[curSeasonIdx] : activeSeasons[0];
      const curEpIdx = curSeason.episodes.findIndex((e: StalkerEpisode) => e.id === currentEpisode.id || e.episodeNumber === currentEpisode.episodeNumber);

      if (curEpIdx >= 0 && curEpIdx < curSeason.episodes.length - 1) {
        selectEpisode(curSeason.episodes[curEpIdx + 1], activeSeries?.name, activeSeries || undefined, activeSeasons);
        return;
      } else if (curSeasonIdx >= 0 && curSeasonIdx < activeSeasons.length - 1) {
        const nextSeason = activeSeasons[curSeasonIdx + 1];
        if (nextSeason.episodes.length > 0) {
          selectEpisode(nextSeason.episodes[0], activeSeries?.name, activeSeries || undefined, activeSeasons);
          return;
        }
      }
      return;
    }

    // 2. Standard Channel Next
    if (!channels.length || !currentChannel) return;
    const idx = channels.findIndex(c => c.id === currentChannel.id);
    const nextIdx = (idx + 1) % channels.length;
    selectChannel(channels[nextIdx]);
  }, [channels, currentChannel, selectChannel, currentEpisode, activeSeasons, activeSeries, selectEpisode]);

  const prevChannel = useCallback(() => {
    // 1. If watching a TV series with active seasons, advance to the previous episode
    if (currentEpisode && activeSeasons.length > 0) {
      const curSeasonIdx = activeSeasons.findIndex(s => s.seasonNumber === currentEpisode.seasonNumber);
      const curSeason = curSeasonIdx >= 0 ? activeSeasons[curSeasonIdx] : activeSeasons[0];
      const curEpIdx = curSeason.episodes.findIndex((e: StalkerEpisode) => e.id === currentEpisode.id || e.episodeNumber === currentEpisode.episodeNumber);

      if (curEpIdx > 0) {
        selectEpisode(curSeason.episodes[curEpIdx - 1], activeSeries?.name, activeSeries || undefined, activeSeasons);
        return;
      } else if (curSeasonIdx > 0) {
        const prevSeason = activeSeasons[curSeasonIdx - 1];
        if (prevSeason.episodes.length > 0) {
          selectEpisode(prevSeason.episodes[prevSeason.episodes.length - 1], activeSeries?.name, activeSeries || undefined, activeSeasons);
          return;
        }
      }
      return;
    }

    // 2. Standard Channel Prev
    if (!channels.length || !currentChannel) return;
    const idx = channels.findIndex(c => c.id === currentChannel.id);
    const prevIdx = (idx - 1 + channels.length) % channels.length;
    selectChannel(channels[prevIdx]);
  }, [channels, currentChannel, selectChannel, currentEpisode, activeSeasons, activeSeries, selectEpisode]);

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
    if (profiles.length <= 1) return;
    await db.profiles.delete(profileId);
    const remaining = await db.profiles.toArray();
    setProfiles(remaining);
    if (activeProfile.id === profileId && remaining.length > 0) {
      await switchProfile(remaining[0]);
    }
  }, [profiles.length, activeProfile.id, switchProfile]);

  // Universal Catalog Search (debounced across full 12,000+ channels and 329,000+ movies)
  useEffect(() => {
    const q = searchQuery.trim();
    if (!q) {
      setSearchResults(null);
      setIsSearching(false);
      return;
    }

    let cancelled = false;
    setIsSearching(true);

    const timer = setTimeout(async () => {
      try {
        const results = await StalkerApi.searchCatalog(
          activeProfile,
          token,
          q,
          'all'
        );
        if (!cancelled) {
          setSearchResults(results);
        }
      } catch (err) {
        console.warn('Catalog search error:', err);
      } finally {
        if (!cancelled) {
          setIsSearching(false);
        }
      }
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, activeProfile, token]);

  // Filtered Channels (hybrid search: immediate local matches combined with server search results)
  const filteredChannels = useMemo(() => {
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      // Search across ALL channels known in the catalog (e.g. CP24, Sportsnet, etc.)
      const allKnown = allChannelsList.length > 0 ? allChannelsList : channels;
      const localMatches = allKnown.filter(c =>
        c.name.toLowerCase().includes(q) ||
        String(c.number).includes(q) ||
        (c.cur_playing && c.cur_playing.toLowerCase().includes(q)) ||
        (c.cur_playing_desc && c.cur_playing_desc.toLowerCase().includes(q))
      );

      if (searchResults && searchResults.length > 0) {
        const seen = new Set<string>();
        const combined: StalkerChannel[] = [];
        for (const ch of [...searchResults, ...localMatches]) {
          if (!seen.has(ch.id)) {
            seen.add(ch.id);
            combined.push(ch);
          }
        }
        return combined;
      }

      return localMatches;
    }

    return channels;
  }, [channels, allChannelsList, searchQuery, searchResults]);

  return {
    profiles,
    activeProfile,
    token,
    mediaType,
    switchMediaType,
    genres,
    selectedGenreId,
    setSelectedGenreId: selectGenre,
    channels,
    allChannels: allChannelsList.length > 0 ? allChannelsList : channels,
    filteredChannels,
    seriesList,
    selectedSeries,
    setSelectedSeries,
    activeSeries,
    setActiveSeries,
    activeSeasons,
    setActiveSeasons,
    currentEpisode,
    selectEpisode,
    currentChannel,
    currentStreamUrl,
    currentEPG,
    searchQuery,
    setSearchQuery,
    isSearching,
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
