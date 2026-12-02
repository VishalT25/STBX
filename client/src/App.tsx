import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { useStalker } from './hooks/useStalker';
import { useFavorites } from './hooks/useFavorites';
import { useKeyboardShortcuts } from './hooks/useKeyboardShortcuts';
import { Sidebar } from './components/Sidebar';
import { Header } from './components/Header';
import { ChannelGrid } from './components/ChannelGrid';
import { VideoPlayer } from './components/VideoPlayer';
import { SettingsModal } from './components/SettingsModal';
import { QuickChannelDrawer } from './components/QuickChannelDrawer';
import { EPGDrawer } from './components/EPGDrawer';
import { OnboardingModal } from './components/OnboardingModal';
import { HomeTheatreView } from './components/HomeTheatreView';
import { SeriesCard } from './components/SeriesCard';
import { SeriesDetailModal } from './components/SeriesDetailModal';
import { MovieDetailModal } from './components/MovieDetailModal';
import { SeriesEpisodeShelf } from './components/SeriesEpisodeShelf';
import { SplashScreen } from './components/SplashScreen';
import { ShortcutsHUDModal } from './components/ShortcutsHUDModal';
import { SessionConflictModal } from './components/SessionConflictModal';
import { StalkerApi } from './services/api';
import { ViewMode, StalkerChannel } from './types';
import { Clapperboard, Globe } from 'lucide-react';
import { KNOWN_LANGUAGES, groupMediaByCanonicalTitle, MediaEdition, isVodChannel } from './utils/mediaNormalization';
import { openExternalUrl } from './utils/openExternal';

export function App() {
  const {
    profiles,
    activeProfile,
    token,
    mediaType,
    switchMediaType,
    genres,
    selectedGenreId,
    setSelectedGenreId,
    channels,
    allChannels,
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
    selectChannel,
    nextChannel,
    prevChannel,
    switchProfile,
    saveProfile,
    deleteProfile
  } = useStalker();

  const { favoriteIds, toggleFavorite } = useFavorites(activeProfile?.id);

  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [isHomeView, setIsHomeView] = useState<boolean>(false);
  const [showSplash, setShowSplash] = useState<boolean>(true);
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [settingsTab, setSettingsTab] = useState<'general' | 'video' | 'audio' | 'portal' | 'about'>('general');
  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(false);
  const [isQuickDrawerOpen, setIsQuickDrawerOpen] = useState<boolean>(false);
  const [isEPGOpen, setIsEPGOpen] = useState<boolean>(false);
  const [selectedMovie, setSelectedMovie] = useState<StalkerChannel | null>(null);
  const [selectedMovieEditions, setSelectedMovieEditions] = useState<MediaEdition[] | undefined>(undefined);
  const [isMiniPlayer, setIsMiniPlayer] = useState<boolean>(false);
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);
  const [vodSubFilter, setVodSubFilter] = useState<'all' | 'movies' | 'series'>('all');
  const [vodLanguageFilter, setVodLanguageFilter] = useState<string>('all');
  const [isShortcutsOpen, setIsShortcutsOpen] = useState<boolean>(false);
  const [isSessionConflictOpen, setIsSessionConflictOpen] = useState<boolean>(false);
  const [previousChannel, setPreviousChannel] = useState<StalkerChannel | null>(null);

  useEffect(() => {
    const handleSessionConflict = () => setIsSessionConflictOpen(true);
    window.addEventListener('stbx:session-conflict', handleSessionConflict);
    return () => window.removeEventListener('stbx:session-conflict', handleSessionConflict);
  }, []);

  useEffect(() => {
    const savedAccent = localStorage.getItem('stbx_theme_color');
    if (savedAccent) {
      document.documentElement.style.setProperty('--theme-accent', savedAccent);
    }
    const savedTone = localStorage.getItem('stbx_theme_bg') || 'obsidian';
    document.documentElement.setAttribute('data-bg', savedTone);
  }, []);

  // Intercept external <a target="_blank"> clicks in Tauri so they open in the system browser
  useEffect(() => {
    const isTauri = Boolean((window as unknown as { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__);
    if (!isTauri) return;

    const handleExternalLinkClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute('href') || '';
      if (href.startsWith('https://') || href.startsWith('http://')) {
        e.preventDefault();
        openExternalUrl(href);
      }
    };

    document.addEventListener('click', handleExternalLinkClick);
    return () => document.removeEventListener('click', handleExternalLinkClick);
  }, []);

  const displayedChannels = useMemo(() => {
    let baseList = filteredChannels;
    if (viewFilter === 'favorites') {
      const favSource = searchQuery.trim() ? filteredChannels : channels;
      baseList = favSource.filter(c => favoriteIds.has(c.id));
    } else if (viewFilter === 'recent') {
      // Accurately filter recent history: VOD section shows movies/series, Live section shows live channels
      const recentBase = mediaType === 'vod'
        ? recentChannels.filter(c => isVodChannel(c))
        : recentChannels.filter(c => !isVodChannel(c));
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        baseList = recentBase.filter(c =>
          c.name.toLowerCase().includes(q) ||
          String(c.number).includes(q) ||
          (c.cur_playing && c.cur_playing.toLowerCase().includes(q))
        );
      } else {
        baseList = recentBase;
      }
    }

    if (mediaType === 'vod') {
      // Ensure only genuine VOD items are in the VOD library view
      baseList = baseList.filter(c => isVodChannel(c));

      if (vodSubFilter === 'movies') {
        baseList = baseList.filter(c => !c.is_series);
      } else if (vodSubFilter === 'series') {
        baseList = baseList.filter(c => Boolean(c.is_series));
      }

      // Group multi-language editions into unified canonical items
      const grouped = groupMediaByCanonicalTitle(baseList, vodLanguageFilter);
      const filtered = vodLanguageFilter === 'all'
        ? grouped
        : grouped.filter(g => g.languages.some(l => l.code === vodLanguageFilter));

      return filtered.map(g => g.primaryEdition);
    }

    return baseList;
  }, [viewFilter, channels, favoriteIds, recentChannels, filteredChannels, mediaType, vodSubFilter, vodLanguageFilter]);

  const { movieCount, seriesCount } = useMemo(() => {
    let baseList = channels;
    if (viewFilter === 'favorites') baseList = channels.filter(c => favoriteIds.has(c.id));
    else if (viewFilter === 'recent') {
      baseList = mediaType === 'vod'
        ? recentChannels.filter(c => isVodChannel(c))
        : recentChannels.filter(c => !isVodChannel(c));
    } else if (searchQuery.trim()) {
      baseList = filteredChannels;
    }

    let mCount = 0;
    let sCount = 0;
    for (const item of baseList) {
      if (item.is_series) sCount++;
      else if (isVodChannel(item)) mCount++;
    }
    return { movieCount: mCount, seriesCount: sCount };
  }, [channels, viewFilter, favoriteIds, recentChannels, searchQuery, filteredChannels, mediaType]);

  const displayedSeries = useMemo(() => {
    if (!searchQuery.trim()) return seriesList;
    const q = searchQuery.toLowerCase().trim();
    return seriesList.filter(s =>
      s.name.toLowerCase().includes(q) ||
      (s.plot && s.plot.toLowerCase().includes(q))
    );
  }, [seriesList, searchQuery]);

  // Smart Previous / Next navigation: navigates series episodes if actively watching a TV show, else channels
  const handleNextMedia = useCallback(() => {
    if (currentEpisode && activeSeasons.length > 0) {
      const allEpisodes = activeSeasons.flatMap(s => s.episodes || []);
      const currentIndex = allEpisodes.findIndex(e => String(e.id) === String(currentEpisode.id));
      if (currentIndex !== -1 && currentIndex < allEpisodes.length - 1) {
        const nextEp = allEpisodes[currentIndex + 1];
        selectEpisode(nextEp, activeSeries?.name || '', activeSeries || undefined, activeSeasons);
        return;
      }
    }
    nextChannel();
  }, [currentEpisode, activeSeasons, activeSeries, selectEpisode, nextChannel]);

  const handlePrevMedia = useCallback(() => {
    if (currentEpisode && activeSeasons.length > 0) {
      const allEpisodes = activeSeasons.flatMap(s => s.episodes || []);
      const currentIndex = allEpisodes.findIndex(e => String(e.id) === String(currentEpisode.id));
      if (currentIndex > 0) {
        const prevEp = allEpisodes[currentIndex - 1];
        selectEpisode(prevEp, activeSeries?.name || '', activeSeries || undefined, activeSeasons);
        return;
      }
    }
    prevChannel();
  }, [currentEpisode, activeSeasons, activeSeries, selectEpisode, prevChannel]);

  // Compute Next Episode for Up Next auto-play prompt
  const nextEpisode = useMemo(() => {
    if (!currentEpisode || !activeSeasons || activeSeasons.length === 0) return null;
    const allEpisodes = activeSeasons.flatMap(s => s.episodes || []);
    const currentIndex = allEpisodes.findIndex(e => String(e.id) === String(currentEpisode.id));
    if (currentIndex !== -1 && currentIndex < allEpisodes.length - 1) {
      return allEpisodes[currentIndex + 1];
    }
    return null;
  }, [currentEpisode, activeSeasons]);

  const handleSelectChannel = (ch: any) => {
    if (currentChannel && currentChannel.id !== ch.id) {
      setPreviousChannel(currentChannel);
    }
    selectChannel(ch);
    setIsHomeView(false);
  };

  const handleRecallChannel = useCallback(() => {
    if (previousChannel) {
      const toRecall = previousChannel;
      setPreviousChannel(currentChannel);
      selectChannel(toRecall);
    }
  }, [previousChannel, currentChannel, selectChannel]);

  useKeyboardShortcuts({
    onNextChannel: handleNextMedia,
    onPrevChannel: handlePrevMedia,
    onRecallChannel: handleRecallChannel,
    onToggleShortcutsHUD: () => setIsShortcutsOpen(prev => !prev),
    onToggleQuickDrawer: () => setIsQuickDrawerOpen(prev => !prev),
    onToggleEPG: () => setIsEPGOpen(prev => !prev),
    onSearchFocus: () => {
      const input = document.querySelector('header input') as HTMLInputElement;
      input?.focus();
    }
  });

  const handleOpenSettings = (tab: 'general' | 'video' | 'audio' | 'portal' | 'about' = 'general') => {
    setSettingsTab(tab);
    setIsSettingsOpen(true);
  };

  const handleSelectSeries = (item: any) => {
    setIsHomeView(false);
    setSelectedSeries({
      id: item.id,
      name: item.name,
      category_id: item.tv_genre_id || item.category_id || '*',
      cover: item.cover || item.logo,
      plot: item.plot || item.cur_playing_desc,
      year: item.year,
      rating: item.rating,
      seasons: item.seasons || []
    });
  };

  const handleSplashComplete = useCallback(() => {
    setShowSplash(false);
    const needsOnboard = !localStorage.getItem('stbx_onboarded');
    if (needsOnboard) {
      setIsOnboardingOpen(true);
    }
  }, []);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#0d0c0e] text-[#f5f5f7] font-sans antialiased">
      {/* macOS Translucent Source List Sidebar */}
      <Sidebar
        profiles={profiles}
        activeProfile={activeProfile}
        mediaType={mediaType}
        onSwitchMediaType={(type) => {
          switchMediaType(type);
          setIsHomeView(false);
        }}
        isHomeView={isHomeView}
        onSelectHome={() => setIsHomeView(true)}
        genres={genres}
        selectedGenreId={selectedGenreId}
        viewFilter={viewFilter}
        favoriteCount={favoriteIds.size}
        recentCount={recentChannels.length}
        channelCount={channels.length}
        onSelectGenre={(gid) => {
          setSelectedGenreId(gid);
          setIsHomeView(false);
        }}
        onSelectViewFilter={(vf) => {
          setViewFilter(vf);
          setIsHomeView(false);
        }}
        onOpenSettings={handleOpenSettings}
        isMobileOpen={isMobileSidebarOpen}
        onMobileClose={() => setIsMobileSidebarOpen(false)}
      />

      {/* Main Grid Viewport */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden relative">
        <Header
          searchQuery={searchQuery}
          onSearchChange={(q) => {
            setSearchQuery(q);
            if (q.trim()) setIsHomeView(false);
          }}
          isSearching={isSearching}
          genres={genres}
          selectedGenreId={selectedGenreId}
          onSelectGenre={setSelectedGenreId}
          mediaType={mediaType}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          onOpenOnboarding={() => setIsOnboardingOpen(true)}
          onOpenSettings={(tab) => {
            setSettingsTab(tab || 'general');
            setIsSettingsOpen(true);
          }}
          onToggleMobileMenu={() => setIsMobileSidebarOpen(prev => !prev)}
          activeChannelName={currentChannel?.name}
          channelCount={allChannels?.length || channels.length}
          channels={searchQuery.trim() ? filteredChannels : (allChannels?.length ? allChannels : channels)}
          seriesList={seriesList}
          onSelectChannel={(ch) => {
            setIsHomeView(false);
            if (mediaType !== 'live') {
              switchMediaType('live');
            }
            handleSelectChannel(ch);
          }}
          onSelectSeries={(s) => {
            setIsHomeView(false);
            if (mediaType !== 'series') {
              switchMediaType('series');
            }
            setSelectedSeries(s);
          }}
          onSelectMovie={(movie, editions) => {
            setIsHomeView(false);
            if (mediaType !== 'vod') {
              switchMediaType('vod');
            }
            setSelectedMovie(movie);
            setSelectedMovieEditions(editions);
          }}
        />

        {isHomeView ? (
          <div className="flex-1 overflow-hidden flex flex-col relative">
            <HomeTheatreView
              channels={channels}
              movies={mediaType === 'vod' ? channels : []}
              recentChannels={recentChannels}
              currentChannel={currentChannel}
              favoriteIds={favoriteIds}
              onSelectChannel={handleSelectChannel}
              onToggleFavorite={toggleFavorite}
              mediaType={mediaType}
            />
          </div>
        ) : (
          <div className="flex-1 overflow-y-auto flex flex-col">
            {/* Main Video Monitor Stage */}
            <div className="p-4 md:p-6 pb-2">
              <VideoPlayer
                channel={currentChannel}
                streamUrl={currentStreamUrl}
                epg={currentEPG}
                isResolving={isResolvingStream}
                isMovie={
                  Boolean(currentEpisode) ||
                  Boolean(currentChannel?.is_series) ||
                  Boolean(currentChannel?.tv_genre_id === 'series') ||
                  Boolean(currentChannel?.tv_genre_id?.startsWith('vod')) ||
                  Boolean(currentChannel?.cmd?.includes('/media/'))
                }
                isSeries={Boolean(currentEpisode) || Boolean(currentChannel?.is_series)}
                mediaType={mediaType}
                onNextChannel={handleNextMedia}
                onPrevChannel={handlePrevMedia}
                onRecallChannel={handleRecallChannel}
                hasPreviousChannel={Boolean(previousChannel)}
                nextEpisodeTitle={nextEpisode?.name}
                onPlayNextEpisode={handleNextMedia}
                onOpenQuickDrawer={() => setIsQuickDrawerOpen(true)}
                onOpenEPG={() => setIsEPGOpen(true)}
                onOpenShortcuts={() => setIsShortcutsOpen(true)}
                isMiniPlayer={isMiniPlayer}
                onToggleMiniPlayer={() => setIsMiniPlayer(!isMiniPlayer)}
              />
            </div>

            {/* Series Episode Shelf - Displayed when actively watching a TV Series */}
            {activeSeries && activeSeasons.length > 0 && currentEpisode && (
              <SeriesEpisodeShelf
                series={activeSeries}
                seasons={activeSeasons}
                currentEpisode={currentEpisode}
                onSelectEpisode={(ep, title) => selectEpisode(ep, title, activeSeries, activeSeasons)}
                onCloseShelf={() => {
                  setActiveSeries(null);
                  setActiveSeasons([]);
                }}
              />
            )}

            {/* Section Sub-header */}
            <div className="px-4 md:px-6 pt-4 pb-2 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/[0.08] mx-4 md:mx-6 mb-2">
              <div className="flex flex-wrap items-center gap-3">
                <h3 className="text-sm font-semibold text-white tracking-tight">
                  {viewFilter === 'favorites'
                    ? (mediaType === 'vod' ? 'Saved Watchlist' : 'Bookmarked Channels')
                    : viewFilter === 'recent'
                    ? (mediaType === 'vod' ? 'Recent History' : 'Recent Channels')
                    : genres.find(g => g.id === selectedGenreId)?.title ||
                      (mediaType === 'vod'
                        ? 'All Movies & Series'
                        : 'All Broadcast Channels')}
                </h3>
                <span className="text-xs text-white/40 tabular-nums">
                  {displayedChannels.length} {mediaType === 'vod' ? 'titles' : 'channels'}
                </span>

                {/* On-Demand Sub-Filter Pills (All / Movies / Series) */}
                {mediaType === 'vod' && (
                  <div className="flex items-center bg-white/[0.06] p-0.5 rounded-xl border border-white/[0.08]">
                    <button
                      onClick={() => setVodSubFilter('all')}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-all ${
                        vodSubFilter === 'all'
                          ? 'bg-white text-black shadow-sm'
                          : 'text-white/60 hover:text-white'
                      }`}
                    >
                      All ({movieCount + seriesCount})
                    </button>
                    <button
                      onClick={() => setVodSubFilter('movies')}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-all ${
                        vodSubFilter === 'movies'
                          ? 'bg-white text-black shadow-sm'
                          : 'text-white/60 hover:text-white'
                      }`}
                    >
                      Movies ({movieCount})
                    </button>
                    <button
                      onClick={() => setVodSubFilter('series')}
                      className={`px-2.5 py-1 text-[11px] font-semibold rounded-lg transition-all ${
                        vodSubFilter === 'series'
                          ? 'bg-white text-black shadow-sm'
                          : 'text-white/60 hover:text-white'
                      }`}
                    >
                      TV Shows ({seriesCount})
                    </button>
                  </div>
                )}

                {/* On-Demand Library Audio Language Selector */}
                {mediaType === 'vod' && (
                  <div className="flex items-center gap-1.5 bg-white/[0.04] px-2.5 py-1 rounded-xl border border-white/[0.08]">
                    <Globe className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                    <select
                      value={vodLanguageFilter}
                      aria-label="Filter library by audio language"
                      onChange={(e) => setVodLanguageFilter(e.target.value)}
                      className="bg-transparent text-white text-[11px] font-semibold focus:outline-none cursor-pointer pr-1"
                    >
                      {KNOWN_LANGUAGES.map((l) => (
                        <option key={l.code} value={l.code} className="bg-[#18171a] text-white">
                          {l.flag} {l.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>

              <div className="text-xs text-white/40 hidden sm:flex items-center gap-2.5 font-medium">
                {mediaType === 'vod' ? (
                  <>
                    <span>Space to play</span>
                    <span>•</span>
                    <span>← / → skip 10s</span>
                    <span>•</span>
                    <span>F fullscreen</span>
                  </>
                ) : (
                  <>
                    <span>↑ / ↓ switch</span>
                    <span>•</span>
                    <span>Space pause</span>
                    <span>•</span>
                    <span>F fullscreen</span>
                  </>
                )}
              </div>
            </div>

            {/* Channels or Series Grid / List */}
            {mediaType === 'series' ? (
              <div className="w-full px-4 md:px-6 pb-24 pt-3">
                {displayedSeries.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center p-16 text-center">
                    <div className="w-14 h-14 rounded-2xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center mb-3 text-white/40">
                      <Clapperboard className="w-6 h-6" />
                    </div>
                    <span className="text-sm font-semibold text-white">No TV Shows Found</span>
                    <p className="text-xs text-[#86868b] mt-1 max-w-sm">
                      No series match your active genre or search query.
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 2xl:grid-cols-7 gap-4">
                    {displayedSeries.map(s => (
                      <SeriesCard key={s.id} series={s} onSelect={setSelectedSeries} />
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <ChannelGrid
                channels={displayedChannels}
                selectedChannel={currentChannel}
                favoriteIds={favoriteIds}
                viewMode={viewMode}
                isLoading={isLoading}
                isMovie={mediaType === 'vod'}
                onSelectChannel={handleSelectChannel}
                onSelectSeries={handleSelectSeries}
                onSelectMovie={setSelectedMovie}
                onToggleFavorite={toggleFavorite}
              />
            )}
          </div>
        )}

        {/* Quick Channel Surf Drawer */}
        <QuickChannelDrawer
          isOpen={isQuickDrawerOpen}
          onClose={() => setIsQuickDrawerOpen(false)}
          channels={channels}
          selectedChannel={currentChannel}
          onSelectChannel={handleSelectChannel}
        />

        {/* EPG Program Guide Drawer */}
        <EPGDrawer
          isOpen={isEPGOpen}
          onClose={() => setIsEPGOpen(false)}
          channel={currentChannel}
          epg={currentEPG}
        />

        {/* Session Conflict / Other-Device Login Popup */}
        <SessionConflictModal
          isOpen={isSessionConflictOpen}
          onClose={() => setIsSessionConflictOpen(false)}
          onReconnect={async () => {
            await StalkerApi.clearCache();
            if (activeProfile) {
              await switchProfile(activeProfile);
            }
          }}
          onOpenSettings={() => {
            setSettingsTab('portal');
            setIsSettingsOpen(true);
          }}
        />

        {/* Full App Preferences Modal (Themes, Video, Audio, Portal, About) */}
        <SettingsModal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          profiles={profiles}
          activeProfile={activeProfile}
          onSaveProfile={saveProfile}
          onDeleteProfile={deleteProfile}
          onSwitchProfile={switchProfile}
          initialTab={settingsTab}
        />

        {/* Apple-Grade Guided Setup Assistant */}
        <OnboardingModal
          isOpen={isOnboardingOpen}
          onClose={() => setIsOnboardingOpen(false)}
          onComplete={async (newProfile) => {
            await saveProfile(newProfile);
            await switchProfile(newProfile);
          }}
          activeProfile={activeProfile}
        />

        {/* Series Detail & Season Episode Browser Modal */}
        {selectedSeries && (
          <SeriesDetailModal
            series={selectedSeries}
            profile={activeProfile}
            token={token}
            currentEpisode={currentEpisode}
            onClose={() => setSelectedSeries(null)}
            onSelectEpisode={(ep, seriesTitle, seriesObj, seasonsList) => {
              selectEpisode(ep, seriesTitle, seriesObj || selectedSeries, seasonsList);
            }}
          />
        )}

        {/* Feature Film Details & Verified Ratings Modal */}
        {selectedMovie && (
          <MovieDetailModal
            movie={selectedMovie}
            isOpen={Boolean(selectedMovie)}
            onClose={() => {
              setSelectedMovie(null);
              setSelectedMovieEditions(undefined);
            }}
            onPlay={(m) => {
              handleSelectChannel(m);
            }}
            isFavorite={favoriteIds.has(selectedMovie.id)}
            onToggleFavorite={toggleFavorite}
            allCatalogMovies={allChannels?.length ? allChannels : channels}
            initialEditions={selectedMovieEditions}
          />
        )}

        {/* Keyboard Shortcuts Cheatsheet Modal */}
        <ShortcutsHUDModal
          isOpen={isShortcutsOpen}
          onClose={() => setIsShortcutsOpen(false)}
        />

        {/* Cinematic Netflix-style 1.5s Startup Intro */}
        {showSplash && <SplashScreen onComplete={handleSplashComplete} durationMs={1500} />}
      </div>
    </div>
  );
}

export default App;
