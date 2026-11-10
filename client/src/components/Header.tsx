import React, { useState, useEffect } from 'react';
import { ViewMode, StalkerGenre } from '../types';
import {
  Search,
  LayoutGrid,
  List,
  SlidersHorizontal,
  X,
  Menu
} from 'lucide-react';

interface HeaderProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  genres: StalkerGenre[];
  selectedGenreId: string;
  onSelectGenre: (genreId: string) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  onOpenSettings: () => void;
  onToggleMobileMenu?: () => void;
  activeChannelName?: string;
}

export const Header: React.FC<HeaderProps> = ({
  searchQuery,
  onSearchChange,
  genres,
  selectedGenreId,
  onSelectGenre,
  viewMode,
  onViewModeChange,
  onOpenSettings,
  onToggleMobileMenu
}) => {
  const [time, setTime] = useState<string>('');

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <header className="h-14 px-4 md:px-6 border-b border-[#30292b] flex items-center justify-between gap-3 bg-[#161415] sticky top-0 z-20 shrink-0">
      <div className="flex items-center gap-3">
        {/* Mobile Menu Hamburger */}
        {onToggleMobileMenu && (
          <button
            onClick={onToggleMobileMenu}
            className="p-1.5 text-[#9a8e91] hover:text-[#eae5e6] md:hidden rounded-sm border border-[#30292b] bg-[#1d1a1b]"
            title="Open Directory Menu"
          >
            <Menu className="w-4 h-4" />
          </button>
        )}

        {/* Search Input */}
        <div className="relative w-48 sm:w-64 md:w-72">
          <Search className="w-3.5 h-3.5 text-[#9a8e91] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={e => onSearchChange(e.target.value)}
            placeholder="Filter index (/)..."
            className="w-full bg-[#1d1a1b] text-xs font-mono text-[#eae5e6] placeholder-[#73686a] rounded-sm pl-8 pr-7 py-1.5 border border-[#30292b] focus:border-[#be123c] focus:outline-none transition-colors duration-150"
          />
          {searchQuery ? (
            <button
              onClick={() => onSearchChange('')}
              className="absolute right-2 top-1/2 -translate-y-1/2 text-[#9a8e91] hover:text-[#eae5e6]"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <span className="hidden sm:inline absolute right-2 top-1/2 -translate-y-1/2 text-[9px] font-mono px-1 py-0.2 bg-[#252123] text-[#9a8e91] border border-[#30292b] rounded-sm">
              /
            </span>
          )}
        </div>
      </div>

      {/* Horizontal Index Categories */}
      <div className="hidden xl:flex items-center gap-1 overflow-x-auto no-scrollbar max-w-xl py-1">
        {genres.slice(0, 6).map(genre => {
          const isSelected = selectedGenreId === genre.id;
          return (
            <button
              key={genre.id}
              onClick={() => onSelectGenre(genre.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded-sm border transition-colors duration-150 ${
                isSelected
                  ? 'bg-[#be123c] text-[#fff1f2] border-[#be123c] font-semibold'
                  : 'bg-[#1d1a1b] text-[#9a8e91] border-[#30292b] hover:text-[#eae5e6] hover:border-[#453a3d]'
              }`}
            >
              {genre.title}
            </button>
          );
        })}
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* View Mode Toggle */}
        <div className="hidden sm:flex items-center border border-[#30292b] bg-[#1d1a1b] rounded-sm p-0.5">
          <button
            onClick={() => onViewModeChange('grid')}
            className={`p-1 rounded-sm transition-colors duration-150 ${
              viewMode === 'grid' ? 'bg-[#2d2427] text-[#fb7185]' : 'text-[#9a8e91] hover:text-[#eae5e6]'
            }`}
            title="Grid Index"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onViewModeChange('list')}
            className={`p-1 rounded-sm transition-colors duration-150 ${
              viewMode === 'list' ? 'bg-[#2d2427] text-[#fb7185]' : 'text-[#9a8e91] hover:text-[#eae5e6]'
            }`}
            title="List Index"
          >
            <List className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Portal Setup */}
        <button
          onClick={onOpenSettings}
          className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono text-[#d4cbcd] bg-[#1d1a1b] border border-[#30292b] hover:border-[#be123c] rounded-sm transition-colors duration-150"
        >
          <SlidersHorizontal className="w-3 h-3 text-[#be123c]" />
          <span className="hidden sm:inline">Portal</span>
        </button>

        {/* Master Clock */}
        <div className="hidden md:flex items-center font-mono text-xs text-[#9a8e91] px-2 py-1 bg-[#1d1a1b] border border-[#30292b] rounded-sm tabular-nums">
          <span className="text-[#be123c] mr-1.5">●</span>
          {time}
        </div>
      </div>
    </header>
  );
};
