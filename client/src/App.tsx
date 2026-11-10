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
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState<boolean>(false);

  const displayedChannels = useMemo(() => {
    if (viewFilter === 'favorites') {
      return channels.filter(c => favoriteIds.has(c.id));
    }
    if (viewFilter === 'recent') {
      return recentChannels;
    }
    return filteredChannels;
  }, [viewFilter, channels, favoriteIds, recentChannels, filteredChannels]);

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
    <div className="flex h-screen w-screen overflow-hidden bg-[#131414] text-[#e8eae8] font-sans antialiased">
      {/* Swiss Sidebar */}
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
        isMobileOpen={isMobileSidebarOpen}
        onMobileClose={() => setIsMobileSidebarOpen(false)}
      />

      {/* Main Grid Viewport */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden relative">
        <Header
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          genres={genres}
          selectedGenreId={selectedGenreId}
          onSelectGenre={setSelectedGenreId}
          viewMode={viewMode}
          onViewModeChange={setViewMode}
          onOpenSettings={() => setIsSettingsOpen(true)}
          onToggleMobileMenu={() => setIsMobileSidebarOpen(prev => !prev)}
          activeChannelName={currentChannel?.name}
        />

        <div className="flex-1 overflow-y-auto flex flex-col">
          {/* Main Video Monitor Stage */}
          <div className="p-4 md:p-6 pb-2">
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

          {/* Section Sub-header */}
          <div className="px-4 md:px-6 pt-3 pb-2 flex items-center justify-between border-b border-[#222524] mx-4 md:mx-6 mb-2">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs uppercase font-bold text-[#e8eae8] tracking-wider">
                {viewFilter === 'favorites'
                  ? 'Bookmarked Channels'
                  : viewFilter === 'recent'
                  ? 'Recent History'
                  : genres.find(g => g.id === selectedGenreId)?.title || 'All Broadcast Channels'}
              </span>
              <span className="font-mono text-[10px] px-1.5 py-0.2 bg-[#1a1c1b] text-[#f59e0b] border border-[#2b2e2d] rounded-sm tabular-nums">
                {displayedChannels.length} ENTRIES
              </span>
            </div>

            <div className="font-mono text-[10px] text-[#929895] hidden sm:flex items-center gap-2">
              <span>NAVIGATE: [↑] [↓]</span>
              <span>SURF: [Q]</span>
              <span>EPG: [E]</span>
            </div>
          </div>

          {/* Channels Grid / List */}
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

        {/* Quick Channel Surf Drawer */}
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

        {/* Settings Modal */}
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
