import React, { useState, useMemo } from 'react';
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
import { ViewMode } from './types';
import { Radio, Sparkles } from 'lucide-react';

export function App() {
  const {
    profiles,
    activeProfile,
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
    deleteProfile
  } = useStalker();

  const { favoriteIds, toggleFavorite } = useFavorites(activeProfile?.id);

  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [isSettingsOpen, setIsSettingsOpen] = useState<boolean>(false);
  const [isQuickDrawerOpen, setIsQuickDrawerOpen] = useState<boolean>(false);
  const [isEPGOpen, setIsEPGOpen] = useState<boolean>(false);
  const [isMiniPlayer, setIsMiniPlayer] = useState<boolean>(false);

  // Compute channels to display according to active filter
  const displayedChannels = useMemo(() => {
    if (viewFilter === 'favorites') {
      return channels.filter(c => favoriteIds.has(c.id));
    }
    if (viewFilter === 'recent') {
      return recentChannels;
    }
    return filteredChannels;
  }, [viewFilter, channels, favoriteIds, recentChannels, filteredChannels]);

  // Global keyboard shortcuts
  useKeyboardShortcuts({
    onNextChannel: nextChannel,
    onPrevChannel: prevChannel,
    onToggleQuickDrawer: () => setIsQuickDrawerOpen(prev => !prev),
    onToggleEPG: () => setIsEPGOpen(prev => !prev),
    onSearchFocus: () => {
      const input = document.querySelector('header input') as HTMLInputElement;
      input?.focus();
    }
  });

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#080C14] text-slate-100 font-sans selection:bg-indigo-500 selection:text-white">
      {/* Sidebar Navigation */}
      <Sidebar
        profiles={profiles}
        activeProfile={activeProfile}
        genres={genres}
        selectedGenreId={selectedGenreId}
        viewFilter={viewFilter}
        favoriteCount={favoriteIds.size}
        recentCount={recentChannels.length}
        channelCount={channels.length}
        onSelectGenre={setSelectedGenreId}
        onSelectViewFilter={setViewFilter}
        onOpenSettings={() => setIsSettingsOpen(true)}
      />

      {/* Main Content Arena */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden relative">
        {/* Top Header */}
        <Header
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          genres={genres}
          selectedGenreId={selectedGenreId}
          onSelectGenre={setSelectedGenreId}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          onOpenSettings={() => setIsSettingsOpen(true)}
          activeChannelName={currentChannel?.name}
        />

        {/* Scrollable Stage Area */}
        <div className="flex-1 overflow-y-auto flex flex-col">
          {/* Main Video Canvas Showcase */}
          <div className="p-6 pb-2">
            <VideoPlayer
              channel={currentChannel}
              streamUrl={currentStreamUrl}
              epg={currentEPG}
              isResolving={isResolvingStream}
              onNextChannel={nextChannel}
              onPrevChannel={prevChannel}
              onOpenQuickDrawer={() => setIsQuickDrawerOpen(true)}
              onOpenEPG={() => setIsEPGOpen(true)}
              isMiniPlayer={isMiniPlayer}
              onToggleMiniPlayer={() => setIsMiniPlayer(!isMiniPlayer)}
            />
          </div>

          {/* Section Title */}
          <div className="px-6 pt-4 pb-2 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse"></span>
              <h2 className="text-base font-bold text-white tracking-wide">
                {viewFilter === 'favorites'
                  ? 'Bookmarked Channels'
                  : viewFilter === 'recent'
                  ? 'Recently Watched'
                  : genres.find(g => g.id === selectedGenreId)?.title || 'All Live Channels'}
              </h2>
              <span className="text-xs font-mono text-slate-500 px-2 py-0.5 rounded-full bg-white/5">
                {displayedChannels.length} Streams
              </span>
            </div>

            <div className="text-xs text-slate-400 flex items-center gap-2">
              <span className="hidden sm:inline">Use <kbd className="font-mono bg-white/10 px-1.5 py-0.5 rounded text-[10px]">↑</kbd> <kbd className="font-mono bg-white/10 px-1.5 py-0.5 rounded text-[10px]">↓</kbd> to surf channels</span>
            </div>
          </div>

          {/* Channel Grid / List */}
          <ChannelGrid
            channels={displayedChannels}
            selectedChannel={currentChannel}
            favoriteIds={favoriteIds}
            viewMode={viewMode}
            isLoading={isLoading}
            onSelectChannel={selectChannel}
            onToggleFavorite={toggleFavorite}
          />
        </div>

        {/* Quick Channel Surf Drawer (overlay inside main view) */}
        <QuickChannelDrawer
          isOpen={isQuickDrawerOpen}
          onClose={() => setIsQuickDrawerOpen(false)}
          channels={channels}
          selectedChannel={currentChannel}
          onSelectChannel={selectChannel}
        />

        {/* EPG Program Guide Drawer */}
        <EPGDrawer
          isOpen={isEPGOpen}
          onClose={() => setIsEPGOpen(false)}
          channel={currentChannel}
          epg={currentEPG}
        />

        {/* Settings & Portal Configuration Modal */}
        <SettingsModal
          isOpen={isSettingsOpen}
          onClose={() => setIsSettingsOpen(false)}
          profiles={profiles}
          activeProfile={activeProfile}
          onSaveProfile={saveProfile}
          onDeleteProfile={deleteProfile}
          onSwitchProfile={switchProfile}
        />
      </div>
    </div>
  );
}

export default App;
