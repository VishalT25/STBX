import React, { useState, useEffect } from 'react';
import { ViewMode, StalkerGenre } from '../types';
import {
  Search,
  LayoutGrid,
  List,
  SlidersHorizontal,
  X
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
  onOpenSettings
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
    <header className="h-14 px-6 border-b border-[#2b3331] flex items-center justify-between gap-4 bg-[#141817] sticky top-0 z-20 shrink-0">
      {/* Search Input - Utilitarian Swiss border */}
      <div className="relative w-72">
        <Search className="w-3.5 h-3.5 text-[#8e9995] absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={e => onSearchChange(e.target.value)}
          placeholder="Filter index (/)..."
          className="w-full bg-[#1b201f] text-xs font-mono text-[#e3e7e5] placeholder-[#66726e] rounded-sm pl-8 pr-7 py-1.5 border border-[#2b3331] focus:border-[#14b8a6] focus:outline-none transition-colors duration-150"
        />
        {searchQuery ? (
          <button
            onClick={() => onSearchChange('')}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-[#8e9995] hover:text-[#e3e7e5]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : (
          <span className="absolute right-2 top-1/2 -translate-y-1/2 text-[9px] font-mono px-1 py-0.2 bg-[#222827] text-[#8e9995] border border-[#2b3331] rounded-sm">
            /
          </span>
        )}
      </div>

      {/* Horizontal Index Categories */}
      <div className="hidden lg:flex items-center gap-1 overflow-x-auto no-scrollbar max-w-xl py-1">
        {genres.slice(0, 6).map(genre => {
          const isSelected = selectedGenreId === genre.id;
          return (
            <button
              key={genre.id}
              onClick={() => onSelectGenre(genre.id)}
              className={`px-2.5 py-1 text-xs font-medium rounded-sm border transition-colors duration-150 ${
                isSelected
                  ? 'bg-[#14b8a6] text-[#042f2e] border-[#14b8a6] font-semibold'
                  : 'bg-[#1b201f] text-[#8e9995] border-[#2b3331] hover:text-[#e3e7e5] hover:border-[#3b4542]'
              }`}
            >
              {genre.title}
            </button>
          );
        })}
      </div>

      {/* Right Controls */}
      <div className="flex items-center gap-3">
        {/* View Mode Toggle */}
        <div className="flex items-center border border-[#2b3331] bg-[#1b201f] rounded-sm p-0.5">
          <button
            onClick={() => onViewModeChange('grid')}
            className={`p-1 rounded-sm transition-colors duration-150 ${
              viewMode === 'grid' ? 'bg-[#262e2c] text-[#14b8a6]' : 'text-[#8e9995] hover:text-[#e3e7e5]'
            }`}
            title="Grid Index"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => onViewModeChange('list')}
            className={`p-1 rounded-sm transition-colors duration-150 ${
              viewMode === 'list' ? 'bg-[#262e2c] text-[#14b8a6]' : 'text-[#8e9995] hover:text-[#e3e7e5]'
            }`}
            title="List Index"
          >
            <List className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Portal Setup */}
        <button
          onClick={onOpenSettings}
          className="flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono text-[#c2cbc8] bg-[#1b201f] border border-[#2b3331] hover:border-[#14b8a6] rounded-sm transition-colors duration-150"
        >
          <SlidersHorizontal className="w-3 h-3 text-[#14b8a6]" />
          <span className="hidden sm:inline">Portal</span>
        </button>

        {/* Master Clock */}
        <div className="hidden md:flex items-center font-mono text-xs text-[#8e9995] px-2 py-1 bg-[#1b201f] border border-[#2b3331] rounded-sm tabular-nums">
          <span className="text-[#14b8a6] mr-1.5">●</span>
          {time}
        </div>
      </div>
    </header>
  );
};
