import React, { useState, useMemo, useRef, useEffect } from 'react';
import { PortalProfile, StalkerGenre, MediaType } from '../types';
import { StbxLogo } from './StbxLogo';
import { BRAND } from '../config/brand';
import {
  Settings,
  Folder,
  Radio,
  Bookmark,
  Clock3,
  Tv,
  Film,
  Clapperboard,
  Search,
  X,
  ChevronRight,
  Compass,
  Coffee
} from 'lucide-react';

interface SidebarProps {
  profiles: PortalProfile[];
  activeProfile: PortalProfile;
  genres: StalkerGenre[];
  selectedGenreId: string;
  mediaType?: MediaType;
  onSwitchMediaType?: (type: MediaType) => void;
  isHomeView?: boolean;
  onSelectHome?: () => void;
  viewFilter: 'all' | 'favorites' | 'recent';
  favoriteCount: number;
  recentCount: number;
  channelCount: number;
  onSelectGenre: (genreId: string) => void;
  onSelectViewFilter: (filter: 'all' | 'favorites' | 'recent') => void;
  onOpenSettings: (tab?: 'general' | 'video' | 'audio' | 'portal' | 'about') => void;
  isMobileOpen?: boolean;
  onMobileClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeProfile,
  genres,
  selectedGenreId,
  mediaType = 'live',
  onSwitchMediaType,
  isHomeView = false,
  onSelectHome,
  viewFilter,
  favoriteCount,
  recentCount,
  channelCount,
  onSelectGenre,
  onSelectViewFilter,
  onOpenSettings,
  isMobileOpen = false,
  onMobileClose
}) => {
  const [categoryFilter, setCategoryFilter] = useState('');
  const activeGenreRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (activeGenreRef.current) {
      activeGenreRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [selectedGenreId]);

  // Clean and deduplicate categories
  const cleanGenres = useMemo(() => {
    const seen = new Set<string>();
    const list: StalkerGenre[] = [];
    const defaultLabel = mediaType === 'vod' ? 'All Movies & Series' : 'All Channels';

    // Single primary 'all' entry at the top
    list.push({ id: 'all', title: defaultLabel, alias: 'all' });
    seen.add('all');
    seen.add('*');
    seen.add(defaultLabel.toLowerCase());

    for (const g of genres) {
      const idKey = String(g.id || '').trim().toLowerCase();
      const titleKey = String(g.title || '').trim().toLowerCase();

      if (
        !titleKey ||
        idKey === 'all' ||
        idKey === '*' ||
        titleKey === 'all' ||
        titleKey.startsWith('all movie') ||
        titleKey.startsWith('all tv show') ||
        titleKey.startsWith('all channel') ||
        titleKey === defaultLabel.toLowerCase()
      ) {
        continue;
      }
      if (seen.has(idKey) || seen.has(titleKey)) {
        continue;
      }
      seen.add(idKey);
      seen.add(titleKey);
      list.push(g);
    }

    if (!categoryFilter.trim()) return list;
    const q = categoryFilter.toLowerCase().trim();
    return list.filter(g => g.id === 'all' || g.title.toLowerCase().includes(q));
  }, [genres, mediaType, categoryFilter]);

  return (
    <>
      {/* Mobile Drawer Backdrop */}
      {isMobileOpen && (
        <div
          onClick={onMobileClose}
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm md:hidden"
        />
      )}

      {/* macOS Translucent Source List Sidebar */}
      <aside
        className={`fixed md:static inset-y-0 left-0 z-40 w-64 bg-[#131215]/95 backdrop-blur-3xl border-r border-white/[0.08] flex flex-col h-screen select-none shrink-0 transition-transform duration-200 ease-in-out md:translate-x-0 ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Top Header Region / Traffic Light Space */}
        <div className="pt-8 pb-3 px-4 flex items-center justify-between" data-tauri-drag-region>
          <StbxLogo variant="full" size={26} />

          <div className="flex items-center gap-1">
            {/* Top Preferences & Settings Button */}
            <button
              onClick={() => onOpenSettings('general')}
              aria-label="App preferences and settings"
              className="p-2 text-white/70 hover:text-white hover:bg-white/[0.08] rounded-lg transition-colors"
              title="Preferences & App Settings"
            >
              <Settings className="w-4 h-4" />
            </button>
            {onMobileClose && (
              <button
                onClick={onMobileClose}
                aria-label="Close sidebar navigation"
                className="p-2 text-white/70 hover:text-white md:hidden rounded-lg"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Scrollable Library & Categories */}
        <div className="flex-1 overflow-y-auto px-2 space-y-4 py-1">
          {/* Primary Library Navigation */}
          <div>
            <div className="px-3 mb-1 text-[11px] font-semibold text-white/50 uppercase tracking-wider">
              Browse
            </div>

            <div className="space-y-0.5">
              {/* Home / Featured Cinema Showcase */}
              {onSelectHome && (
                <button
                  onClick={onSelectHome}
                  className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-xs transition-colors duration-150 ${
                    isHomeView
                      ? 'bg-white/[0.12] text-white font-medium shadow-sm'
                      : 'text-white/70 hover:text-white hover:bg-white/[0.05]'
                  }`}
                >
                  <div className="flex items-center gap-2.5 truncate">
                    <Compass className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                    <span>Featured Home</span>
                  </div>
                </button>
              )}

              {/* Live Channels */}
              <button
                onClick={() => {
                  onSwitchMediaType?.('live');
                  onSelectViewFilter('all');
                }}
                className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-xs transition-colors duration-150 ${
                  !isHomeView && mediaType === 'live' && viewFilter === 'all' && (selectedGenreId === 'all' || selectedGenreId === '*')
                    ? 'bg-white/[0.12] text-white font-medium shadow-sm'
                    : 'text-white/70 hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                <div className="flex items-center gap-2.5 truncate">
                  <Radio className="w-3.5 h-3.5 text-white/60" />
                  <span>Live TV</span>
                </div>
                {mediaType === 'live' && (
                  <span className="text-[10px] text-white/60 tabular-nums">{channelCount}</span>
                )}
              </button>

              {/* Movies & Series (On-Demand) */}
              <button
                onClick={() => {
                  onSwitchMediaType?.('vod');
                  onSelectViewFilter('all');
                }}
                className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-xs transition-colors duration-150 ${
                  !isHomeView && mediaType === 'vod' && viewFilter === 'all' && (selectedGenreId === '*' || selectedGenreId === 'all')
                    ? 'bg-white/[0.12] text-white font-medium shadow-sm'
                    : 'text-white/70 hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                <div className="flex items-center gap-2.5 truncate">
                  <Film className="w-3.5 h-3.5 text-white/60" />
                  <span>Movies & Series</span>
                </div>
                {mediaType === 'vod' && (
                  <span className="text-[10px] text-white/60 tabular-nums">{channelCount}</span>
                )}
              </button>

              {/* Favorites */}
              <button
                onClick={() => onSelectViewFilter('favorites')}
                className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-xs transition-colors duration-150 ${
                  !isHomeView && viewFilter === 'favorites'
                    ? 'bg-white/[0.12] text-white font-medium shadow-sm'
                    : 'text-white/70 hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                <div className="flex items-center gap-2.5 truncate">
                  <Bookmark className="w-3.5 h-3.5 text-rose-400" />
                  <span>Favorites</span>
                </div>
                {favoriteCount > 0 && (
                  <span className="text-[10px] text-rose-300 tabular-nums">{favoriteCount}</span>
                )}
              </button>

              {/* Recently Played */}
              <button
                onClick={() => onSelectViewFilter('recent')}
                className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-xs transition-colors duration-150 ${
                  !isHomeView && viewFilter === 'recent'
                    ? 'bg-white/[0.12] text-white font-medium shadow-sm'
                    : 'text-white/70 hover:text-white hover:bg-white/[0.05]'
                }`}
              >
                <div className="flex items-center gap-2.5 truncate">
                  <Clock3 className="w-3.5 h-3.5 text-white/60" />
                  <span>Recently Played</span>
                </div>
                {recentCount > 0 && (
                  <span className="text-[10px] text-white/60 tabular-nums">{recentCount}</span>
                )}
              </button>
            </div>
          </div>

          {/* Categories Section */}
          <div>
            <div className="px-3 mb-1.5 flex items-center justify-between">
              <span className="text-[11px] font-semibold text-white/50 uppercase tracking-wider">
                {mediaType === 'series' ? 'Series Genres' : (mediaType === 'vod' ? 'Movie Genres' : 'Live Categories')}
              </span>
              <span className="text-[10px] text-white/50 tabular-nums">{cleanGenres.length}</span>
            </div>

            {/* Filter Search Input */}
            <div className="px-2 mb-2">
              <div className="relative">
                <Search className="w-3 h-3 text-white/40 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={categoryFilter}
                  onChange={e => setCategoryFilter(e.target.value)}
                  placeholder="Filter categories…"
                  aria-label="Filter category list"
                  className="w-full bg-white/[0.05] hover:bg-white/[0.08] focus:bg-white/[0.10] border border-white/[0.08] focus:border-[var(--theme-accent)] rounded-lg pl-7 pr-6 py-1 text-[11px] text-white placeholder-white/30 focus:outline-none transition-colors"
                />
                {categoryFilter && (
                  <button
                    onClick={() => setCategoryFilter('')}
                    aria-label="Clear category filter"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-white/40 hover:text-white"
                  >
                    <X className="w-2.5 h-2.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Genre List */}
            <div className="space-y-0.5">
              {cleanGenres.map(genre => {
                const isSelected = !isHomeView && selectedGenreId === genre.id && viewFilter === 'all';
                return (
                  <button
                    key={genre.id}
                    ref={isSelected ? activeGenreRef : undefined}
                    onClick={() => {
                      onSelectViewFilter('all');
                      onSelectGenre(genre.id);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-xs text-left transition-colors duration-150 ${
                      isSelected
                        ? 'bg-white/[0.14] text-white font-medium shadow-sm'
                        : 'text-white/70 hover:text-white hover:bg-white/[0.05]'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <Folder
                        className={`w-3.5 h-3.5 shrink-0 ${
                          isSelected ? 'text-[var(--theme-accent)]' : 'text-white/40'
                        }`}
                      />
                      <span className="truncate">{genre.title}</span>
                    </div>

                    {isSelected && (
                      <ChevronRight className="w-3.5 h-3.5 text-white/60 shrink-0 ml-1" />
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Bottom Hardware Status Card (NO DOTS) */}
        <div className="p-3 border-t border-white/[0.08] bg-black/20">
          <div
            onClick={() => onOpenSettings('portal')}
            className="p-2.5 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.06] cursor-pointer transition-all flex items-center justify-between"
            title="Configure Stalker Portal"
          >
            <div className="min-w-0">
              <span className="text-xs font-semibold text-white truncate max-w-[140px] block">
                {activeProfile.name}
              </span>
              <span className="text-[10px] font-mono text-white/60 block mt-0.5 truncate">
                {activeProfile.macAddress}
              </span>
            </div>

            <ChevronRight className="w-3.5 h-3.5 text-white/40" />
          </div>

          <a
            href={BRAND.supportUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-2 flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-amber-300/80 hover:text-amber-200 hover:bg-amber-500/10 transition-colors"
            title="STBX is free — buy me a coffee to help keep it running"
          >
            <Coffee className="w-3 h-3" />
            <span>Support STBX</span>
          </a>
        </div>
      </aside>
    </>
  );
};
