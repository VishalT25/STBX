import React, { useState, useEffect, useMemo, useRef } from 'react';
import { ViewMode, StalkerGenre, MediaType, StalkerChannel, StalkerSeries } from '../types';
import { StbxLogo } from './StbxLogo';
import { ChannelLogo } from './ChannelLogo';
import { parseChannelBranding } from '../utils/channelBranding';
import {
  KNOWN_LANGUAGES,
  parseMediaTitle,
  groupMediaByCanonicalTitle,
  UnifiedMediaItem,
  LanguageInfo,
  MediaEdition
} from '../utils/mediaNormalization';
import {
  Search,
  LayoutGrid,
  List,
  X,
  Menu,
  AlertTriangle,
  Tv,
  Film,
  Clapperboard,
  Play,
  Globe
} from 'lucide-react';

interface HeaderProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  isSearching?: boolean;
  genres: StalkerGenre[];
  selectedGenreId: string;
  onSelectGenre?: (genreId: string) => void;
  mediaType?: MediaType;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  onOpenOnboarding?: () => void;
  onOpenSettings?: (tab?: 'general' | 'video' | 'audio' | 'portal' | 'about') => void;
  onToggleMobileMenu?: () => void;
  activeChannelName?: string;
  channelCount?: number;
  channels?: StalkerChannel[];
  seriesList?: StalkerSeries[];
  onSelectChannel?: (channel: StalkerChannel) => void;
  onSelectSeries?: (series: StalkerSeries) => void;
  onSelectMovie?: (movie: StalkerChannel, editions?: MediaEdition[]) => void;
}

export const Header: React.FC<HeaderProps> = ({
  searchQuery,
  onSearchChange,
  isSearching = false,
  genres,
  selectedGenreId,
  mediaType = 'live',
  viewMode,
  onViewModeChange,
  onOpenOnboarding,
  onOpenSettings,
  onToggleMobileMenu,
  channelCount,
  channels = [],
  seriesList = [],
  onSelectChannel,
  onSelectSeries,
  onSelectMovie
}) => {
  const [time, setTime] = useState<string>('');
  const [subAlert, setSubAlert] = useState<{ type: 'danger' | 'warning'; text: string } | null>(null);
  const [isFocused, setIsFocused] = useState<boolean>(false);
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);
  const [selectedLanguage, setSelectedLanguage] = useState<string>('all');
  const searchContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const checkExpiry = () => {
      const dateStr = localStorage.getItem('stbx_sub_expiry');
      if (!dateStr) {
        setSubAlert(null);
        return;
      }
      const target = new Date(dateStr + 'T00:00:00');
      const now = new Date();
      now.setHours(0, 0, 0, 0);
      const diffMs = target.getTime() - now.getTime();
      const days = Math.round(diffMs / (1000 * 60 * 60 * 24));

      if (days < 0) {
        setSubAlert({ type: 'danger', text: 'Sub Expired' });
      } else if (days === 0) {
        setSubAlert({ type: 'warning', text: 'Sub Ends Today!' });
      } else if (days <= 7) {
        setSubAlert({ type: 'warning', text: `Sub Ends: ${days}d` });
      } else {
        setSubAlert(null);
      }
    };

    checkExpiry();
    const interval = setInterval(checkExpiry, 15000);
    return () => clearInterval(interval);
  }, []);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setIsFocused(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Intelligent multi-category partitioned search with deduplication & language clustering
  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return { movies: [], series: [], liveChannels: [], detectedLanguages: [] };

    // 1. Separate items into Movies (VOD), TV Series, and Live Channels
    const matchingMoviesRaw: StalkerChannel[] = [];
    const matchingLiveRaw: StalkerChannel[] = [];
    const matchingSeriesFromChannels: StalkerSeries[] = [];

    for (const c of channels) {
      const nameMatch = c.name.toLowerCase().includes(q);
      const descMatch = c.cur_playing && c.cur_playing.toLowerCase().includes(q);
      const numMatch = String(c.number).includes(q);

      if (!nameMatch && !descMatch && !numMatch) continue;

      if (c.is_series || c.tv_genre_id === 'series') {
        matchingSeriesFromChannels.push({
          id: c.id,
          name: c.name,
          category_id: c.tv_genre_id || 'series',
          cover: c.logo,
          plot: c.cur_playing_desc || c.cur_playing,
          year: c.year,
          rating: c.rating,
          seasons: []
        });
      } else if (
        Boolean(c.tv_genre_id?.startsWith('vod')) ||
        Boolean(c.cmd?.includes('/media/')) ||
        Boolean(c.year)
      ) {
        matchingMoviesRaw.push(c);
      } else {
        matchingLiveRaw.push(c);
      }
    }

    // 2. Group movies by canonical title and deduplicate multi-language editions
    const groupedMovies = groupMediaByCanonicalTitle(matchingMoviesRaw, selectedLanguage);

    // Extract all unique languages present in current matching movies
    const detectedLanguagesMap = new Map<string, LanguageInfo>();
    for (const m of groupedMovies) {
      for (const lang of m.languages) {
        if (lang.code !== 'all' && lang.code !== 'live' && !detectedLanguagesMap.has(lang.code)) {
          detectedLanguagesMap.set(lang.code, lang);
        }
      }
    }
    const detectedLanguages = Array.from(detectedLanguagesMap.values());

    // Filter grouped movies by active language
    const filteredMovies = selectedLanguage === 'all'
      ? groupedMovies
      : groupedMovies.filter(m => m.languages.some(l => l.code === selectedLanguage));

    // 3. Match TV Series (combining seriesList + series returned from channels/search)
    const seriesSeen = new Set<string>();
    const combinedSeries: StalkerSeries[] = [];

    for (const s of [...seriesList, ...matchingSeriesFromChannels]) {
      const sName = s.name.toLowerCase();
      const sPlot = (s.plot || '').toLowerCase();
      if ((sName.includes(q) || sPlot.includes(q)) && !seriesSeen.has(s.id)) {
        seriesSeen.add(s.id);
        combinedSeries.push(s);
      }
    }

    return {
      movies: filteredMovies.slice(0, 8),
      series: combinedSeries.slice(0, 5),
      liveChannels: matchingLiveRaw.slice(0, 6),
      detectedLanguages
    };
  }, [channels, seriesList, searchQuery, selectedLanguage]);

  const filterDropdownLanguages = useMemo(() => {
    return KNOWN_LANGUAGES;
  }, []);

  const allFlatMatches = useMemo(() => {
    const items: Array<
      | { type: 'movie'; data: UnifiedMediaItem }
      | { type: 'series'; data: StalkerSeries }
      | { type: 'channel'; data: StalkerChannel }
    > = [];
    searchResults.movies.forEach(m => items.push({ type: 'movie', data: m }));
    searchResults.series.forEach(s => items.push({ type: 'series', data: s }));
    searchResults.liveChannels.forEach(c => items.push({ type: 'channel', data: c }));
    return items;
  }, [searchResults]);

  const showDropdown = isFocused && searchQuery.trim().length > 0;

  const handleSelectMatch = (item: typeof allFlatMatches[0]) => {
    if (item.type === 'movie') {
      if (onSelectMovie) {
        onSelectMovie(item.data.primaryEdition, item.data.editions);
      } else if (onSelectChannel) {
        onSelectChannel(item.data.primaryEdition);
      }
    } else if (item.type === 'series') {
      onSelectSeries?.(item.data);
    } else if (item.type === 'channel') {
      onSelectChannel?.(item.data);
    }
    setIsFocused(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!showDropdown) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex(prev => (prev < allFlatMatches.length - 1 ? prev + 1 : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex(prev => (prev > 0 ? prev - 1 : allFlatMatches.length - 1));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (selectedIndex >= 0 && selectedIndex < allFlatMatches.length) {
        handleSelectMatch(allFlatMatches[selectedIndex]);
      } else if (allFlatMatches.length > 0) {
        // Automatically select and launch top search result on Enter!
        handleSelectMatch(allFlatMatches[0]);
      }
    } else if (e.key === 'Escape') {
      setIsFocused(false);
    }
  };

  const isMacOS =
    typeof navigator !== 'undefined' && /Macintosh|Mac OS X/i.test(navigator.userAgent);

  const activeGenreTitle =
    genres.find(g => g.id === selectedGenreId)?.title ||
    (mediaType === 'vod' ? 'All Movies & Series' : 'All Channels');

  return (
    <header
      data-tauri-drag-region={isMacOS ? '' : undefined}
      className="h-14 px-4 md:px-6 border-b border-white/[0.08] flex items-center justify-between gap-4 bg-[#141316]/90 backdrop-blur-2xl sticky top-0 z-40 shrink-0"
    >
      <div className="flex items-center gap-3 flex-1 max-w-xl">
        {/* Mobile Sidebar Hamburger & Logo */}
        <div className="flex items-center gap-2 md:hidden">
          {onToggleMobileMenu && (
            <button
              onClick={onToggleMobileMenu}
              aria-label="Toggle directory sidebar"
              className="p-2 text-white/70 hover:text-white rounded-lg bg-white/[0.06] border border-white/[0.08]"
              title="Open Menu"
            >
              <Menu className="w-4 h-4" />
            </button>
          )}
          <StbxLogo variant="badge" size={28} />
        </div>

        {/* Universal Search Bar with Live Autofill Popover */}
        <div ref={searchContainerRef} className="relative flex-1">
          <Search className="w-3.5 h-3.5 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            role="combobox"
            aria-expanded={showDropdown}
            aria-haspopup="listbox"
            aria-autocomplete="list"
            onFocus={() => {
              setIsFocused(true);
              setSelectedIndex(-1);
            }}
            onChange={e => {
              onSearchChange(e.target.value);
              setIsFocused(true);
              setSelectedIndex(-1);
            }}
            onKeyDown={handleKeyDown}
            placeholder="Search channels, series, and movies"
            aria-label="Search channels, series, and movies"
            className="w-full bg-white/[0.06] hover:bg-white/[0.08] focus:bg-white/[0.10] text-xs text-white placeholder-white/50 rounded-xl pl-9 pr-8 py-2 border border-white/[0.08] focus:border-[var(--theme-accent)] focus:outline-none transition-all shadow-sm"
          />

          {/* Glitch-Free Spinner & Controls */}
          {isSearching ? (
            <div className="absolute right-3 top-0 bottom-0 flex items-center justify-center pointer-events-none">
              <div className="w-3.5 h-3.5 border-2 border-[var(--theme-accent)] border-t-transparent rounded-full animate-spin" />
            </div>
          ) : searchQuery ? (
            <div className="absolute right-2.5 top-0 bottom-0 flex items-center justify-center">
              <button
                type="button"
                onClick={() => {
                  onSearchChange('');
                  setSelectedIndex(-1);
                }}
                aria-label="Clear search input"
                className="text-white/40 hover:text-white p-1"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="absolute right-3 top-0 bottom-0 flex items-center justify-center pointer-events-none">
              <kbd className="hidden sm:inline-flex items-center text-[10px] font-medium px-1.5 py-0.5 bg-white/[0.08] text-white/50 border border-white/[0.08] rounded-md font-mono">
                /
              </kbd>
            </div>
          )}

          {/* Instant Live Results / Autofill Dropdown */}
          {showDropdown && (
            <div className="absolute top-full left-0 right-0 mt-2 bg-[#161518]/95 backdrop-blur-3xl border border-white/[0.12] rounded-2xl shadow-[0_24px_64px_rgba(0,0,0,0.85)] overflow-hidden z-50 animate-in fade-in slide-in-from-top-1">
              
              {/* Language Audio Filter Dropdown */}
              <div className="px-3.5 py-2 bg-black/40 border-b border-white/[0.08] flex items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 text-xs text-white/50">
                  <Globe className="w-3.5 h-3.5 text-[var(--theme-accent)]" />
                  <span className="text-[11px] font-semibold text-white/80">Audio Language:</span>
                </div>
                <select
                  value={selectedLanguage}
                  aria-label="Filter search results by audio language"
                  onChange={(e) => {
                    e.stopPropagation();
                    setSelectedLanguage(e.target.value);
                  }}
                  className="bg-white/[0.08] hover:bg-white/[0.14] border border-white/[0.12] text-white text-xs rounded-xl px-2.5 py-1 focus:outline-none focus:border-[var(--theme-accent)] transition-all cursor-pointer font-medium max-w-[200px]"
                >
                  {filterDropdownLanguages.map((lang) => (
                    <option key={lang.code} value={lang.code} className="bg-[#18171a] text-white">
                      {lang.flag} {lang.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="max-h-96 overflow-y-auto p-1.5 space-y-1">
                {/* 1. Feature Films Matching (Deduplicated with Language Badges) */}
                {searchResults.movies.length > 0 && (
                  <div>
                    <div className="px-3 py-1.5 text-[10px] font-semibold text-white/40 uppercase tracking-wider flex items-center gap-1.5">
                      <Film className="w-3 h-3 text-[var(--theme-accent)]" />
                      <span>Feature Films</span>
                    </div>
                    {searchResults.movies.map((m, idx) => {
                      const isHighlighted = selectedIndex === idx;
                      return (
                        <div
                          key={m.canonicalId}
                          role="option"
                          aria-selected={isHighlighted}
                          onClick={() => handleSelectMatch({ type: 'movie', data: m })}
                          className={`flex items-center justify-between p-2 rounded-xl min-h-[48px] cursor-pointer transition-all ${
                            isHighlighted
                              ? 'bg-[var(--theme-accent)]/20 ring-1 ring-[var(--theme-accent)]/40 text-white shadow-sm'
                              : 'hover:bg-white/[0.06] text-white/80 hover:text-white'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {m.logo ? (
                              <img
                                src={m.logo}
                                alt={m.canonicalTitle}
                                className="w-8 h-11 rounded-lg object-cover bg-black/40 shrink-0"
                              />
                            ) : (
                              <div className="w-8 h-11 rounded-lg bg-white/[0.06] flex items-center justify-center shrink-0">
                                <Film className="w-4 h-4 text-white/50" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="text-xs font-semibold text-white truncate">
                                  {m.canonicalTitle}
                                </span>
                                {m.hd && (
                                  <span className="px-1 py-0.2 rounded bg-[var(--theme-accent)]/20 text-[var(--theme-accent)] text-[9px] font-bold">
                                    HD
                                  </span>
                                )}
                                {m.year && (
                                  <span className="text-[10px] text-white/40">
                                    {m.year}
                                  </span>
                                )}
                              </div>
                              {/* Language audio badges (interactive 1-click select) */}
                              <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                {m.editions.map((ed) => (
                                  <button
                                    key={ed.channel.id}
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onSelectMovie?.(ed.channel, m.editions);
                                      setIsFocused(false);
                                    }}
                                    className="inline-flex items-center gap-1 text-[10px] text-white/80 hover:text-white bg-white/[0.08] hover:bg-white/[0.2] border border-white/[0.1] px-1.5 py-0.5 rounded-md transition-colors cursor-pointer"
                                    title={`Watch ${m.canonicalTitle} in ${ed.language}`}
                                  >
                                    <span>{ed.flag}</span>
                                    <span>{ed.language}</span>
                                    {ed.quality && (
                                      <span className="text-[8px] opacity-70 font-mono">({ed.quality})</span>
                                    )}
                                  </button>
                                ))}
                                {m.editions.length > 1 && (
                                  <span className="text-[9px] text-[var(--theme-accent)] font-semibold">
                                    • {m.editions.length} audio tracks
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 ml-2">
                            <span className="text-[10px] font-medium text-white/50 bg-white/[0.06] px-2 py-0.5 rounded-md">
                              Movie
                            </span>
                            <Play className="w-3 h-3 text-white/40" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* 2. TV Series Matching */}
                {searchResults.series.length > 0 && (
                  <div className="pt-1">
                    <div className="px-3 py-1.5 text-[10px] font-semibold text-white/40 uppercase tracking-wider flex items-center gap-1.5">
                      <Clapperboard className="w-3 h-3 text-[var(--theme-accent)]" />
                      <span>TV Series</span>
                    </div>
                    {searchResults.series.map((s, idx) => {
                      const globalIdx = searchResults.movies.length + idx;
                      const isHighlighted = selectedIndex === globalIdx;
                      return (
                        <div
                          key={s.id}
                          role="option"
                          aria-selected={isHighlighted}
                          onClick={() => handleSelectMatch({ type: 'series', data: s })}
                          className={`flex items-center justify-between p-2 rounded-xl min-h-[48px] cursor-pointer transition-all ${
                            isHighlighted
                              ? 'bg-[var(--theme-accent)]/20 ring-1 ring-[var(--theme-accent)]/40 text-white shadow-sm'
                              : 'hover:bg-white/[0.06] text-white/80 hover:text-white'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            {s.cover ? (
                              <img
                                src={s.cover}
                                alt={s.name}
                                className="w-8 h-11 rounded-lg object-cover bg-black/40 shrink-0"
                              />
                            ) : (
                              <div className="w-8 h-11 rounded-lg bg-white/[0.06] flex items-center justify-center shrink-0">
                                <Clapperboard className="w-4 h-4 text-white/50" />
                              </div>
                            )}
                            <div className="min-w-0">
                              <span className="text-xs font-semibold text-white truncate block">
                                {s.name}
                              </span>
                              <p className="text-[10px] text-white/40 truncate">
                                {s.plot || (s.year ? `Released in ${s.year}` : 'Series')}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 ml-2">
                            {s.rating && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-300 text-[9px] font-semibold">
                                ★ {s.rating}
                              </span>
                            )}
                            <span className="text-[10px] font-medium text-white/50 bg-white/[0.06] px-2 py-0.5 rounded-md">
                              Series
                            </span>
                            <Play className="w-3 h-3 text-white/40" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* 3. Live Broadcast Channels Matching */}
                {searchResults.liveChannels.length > 0 && (
                  <div className="pt-1">
                    <div className="px-3 py-1.5 text-[10px] font-semibold text-white/40 uppercase tracking-wider flex items-center gap-1.5">
                      <Tv className="w-3 h-3 text-[var(--theme-accent)]" />
                      <span>Live Channels</span>
                    </div>
                    {searchResults.liveChannels.map((ch, idx) => {
                      const globalIdx = searchResults.movies.length + searchResults.series.length + idx;
                      const isHighlighted = selectedIndex === globalIdx;
                      const branding = parseChannelBranding(ch);
                      return (
                        <div
                          key={ch.id}
                          role="option"
                          aria-selected={isHighlighted}
                          onClick={() => handleSelectMatch({ type: 'channel', data: ch })}
                          className={`flex items-center justify-between p-2 rounded-xl min-h-[44px] cursor-pointer transition-all ${
                            isHighlighted
                              ? 'bg-[var(--theme-accent)]/20 ring-1 ring-[var(--theme-accent)]/40 text-white shadow-sm'
                              : 'hover:bg-white/[0.06] text-white/80 hover:text-white'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <ChannelLogo channel={ch} size={32} />
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-semibold text-white truncate">
                                  {branding.cleanName}
                                </span>
                                {ch.hd && (
                                  <span className="px-1 py-0.2 rounded bg-[var(--theme-accent)]/20 text-[var(--theme-accent)] text-[9px] font-bold">
                                    HD
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] text-white/50 truncate">
                                {branding.displayInfo}
                              </p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0 ml-2">
                            <span className="text-[10px] font-mono text-white/40">
                              CH {ch.number}
                            </span>
                            <Play className="w-3 h-3 text-white/40" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}

                {/* Empty / Searching State */}
                {searchResults.movies.length === 0 && searchResults.series.length === 0 && searchResults.liveChannels.length === 0 && (
                  <div className="py-8 text-center px-4">
                    {isSearching ? (
                      <div className="flex items-center justify-center gap-2 text-xs text-white/60">
                        <div className="w-3.5 h-3.5 border-2 border-[var(--theme-accent)] border-t-transparent rounded-full animate-spin" />
                        <span>Searching catalog for &ldquo;{searchQuery}&rdquo;…</span>
                      </div>
                    ) : (
                      <p className="text-xs text-white/60">
                        No matches found for &ldquo;{searchQuery}&rdquo;
                        {selectedLanguage !== 'all' && (
                          <span className="text-white/40 block mt-1">
                            in {KNOWN_LANGUAGES.find(l => l.code === selectedLanguage)?.name}. Try selecting &ldquo;All Languages&rdquo;.
                          </span>
                        )}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Popover Footer Info */}
              <div className="px-3 py-1.5 bg-black/40 border-t border-white/[0.06] flex items-center justify-between text-[10px] text-white/40 font-mono">
                <span>↑↓ navigate • Enter to play</span>
                <span>Esc to dismiss</span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right Toolbar Controls (Category Badge, View Mode, Setup Assistant, Clock) */}
      <div className="flex items-center gap-2 sm:gap-2.5">
        {/* Subscription Expiration Alert Notification */}
        {subAlert && (
          <button
            onClick={() => onOpenSettings?.('about')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-semibold border transition-all animate-pulse active:scale-95 ${
              subAlert.type === 'danger'
                ? 'bg-rose-500/20 border-rose-500/40 text-rose-300 hover:bg-rose-500/30'
                : 'bg-amber-500/20 border-amber-500/40 text-amber-300 hover:bg-amber-500/30'
            }`}
            title="Click to manage subscription in Settings"
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span>{subAlert.text}</span>
          </button>
        )}

        {/* Active Category Badge */}
        <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 bg-white/[0.05] hover:bg-white/[0.08] border border-white/[0.08] rounded-xl text-xs select-none transition-colors">
          <span className="font-semibold text-white tracking-tight">{activeGenreTitle}</span>
          {typeof channelCount === 'number' && channelCount > 0 && (
            <span className="text-[11px] text-white/60 tabular-nums">
              ({channelCount})
            </span>
          )}
        </div>

        {/* View Mode Segmented Control */}
        <div className="flex items-center bg-white/[0.06] border border-white/[0.08] rounded-xl p-0.5">
          <button
            onClick={() => onViewModeChange('grid')}
            aria-label="Switch to grid layout"
            className={`p-1.5 rounded-lg transition-colors ${
              viewMode === 'grid'
                ? 'bg-white/[0.16] text-white shadow-sm'
                : 'text-white/50 hover:text-white'
            }`}
            title="Grid View"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onViewModeChange('list')}
            aria-label="Switch to list layout"
            className={`p-1.5 rounded-lg transition-colors ${
              viewMode === 'list'
                ? 'bg-white/[0.16] text-white shadow-sm'
                : 'text-white/50 hover:text-white'
            }`}
            title="List View"
          >
            <List className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Hardware Setup Wizard Quick Trigger */}
        {onOpenOnboarding && (
          <button
            onClick={onOpenOnboarding}
            aria-label="Launch Setup Wizard and view current MAC address"
            className="p-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-white/70 hover:text-white transition-colors flex items-center justify-center"
            title="Setup Wizard & Current MAC Address"
          >
            <StbxLogo variant="icon" size={14} className="text-white/80" />
          </button>
        )}

        {/* Clean System Clock */}
        <div className="hidden md:flex items-center text-xs text-white/60 px-3 py-1.5 bg-white/[0.04] border border-white/[0.06] rounded-xl tabular-nums font-medium">
          {time}
        </div>
      </div>
    </header>
  );
};
