import React, { useState, useEffect, useRef } from 'react';
import { ViewMode, StalkerGenre } from '../types';
import {
  Search,
  LayoutGrid,
  List,
  SlidersHorizontal,
  X,
  Radio,
  Clock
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
  onOpenSettings,
  activeChannelName
}) => {
  const [time, setTime] = useState<string>('');
  const searchInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      setTime(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    };
    updateTime();
    const interval = setInterval(updateTime, 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <header className="h-16 px-6 border-b border-white/5 flex items-center justify-between gap-4 bg-[#080C14]/80 backdrop-blur-md sticky top-0 z-20 shrink-0">
      {/* Left: Search input */}
      <div className="relative w-80">
        <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          ref={searchInputRef}
          type="text"
          value={searchQuery}
          onChange={e => onSearchChange(e.target.value)}
          placeholder="Search channels, numbers, shows... (Press /)"
          className="w-full bg-[#111726] text-xs text-white placeholder-slate-500 rounded-xl pl-9 pr-8 py-2.5 border border-white/5 focus:border-indigo-500 focus:outline-none focus:ring-1 focus:ring-indigo-500/50 transition-all"
        />
        {searchQuery ? (
          <button
            onClick={() => onSearchChange('')}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        ) : (
          <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/5 text-slate-500 border border-white/5">
            /
          </span>
        )}
      </div>

      {/* Middle: Horizontal Category Chips */}
      <div className="hidden lg:flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-xl py-1">
        {genres.slice(0, 6).map(genre => {
          const isSelected = selectedGenreId === genre.id;
          return (
            <button
              key={genre.id}
              onClick={() => onSelectGenre(genre.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                isSelected
                  ? 'bg-indigo-600 text-white shadow-glow'
                  : 'glass-pill text-slate-300 hover:text-white'
              }`}
            >
              {genre.title}
            </button>
          );
        })}
      </div>

      {/* Right: Controls & Time */}
      <div className="flex items-center gap-3">
        {/* View Mode Toggle */}
        <div className="flex items-center bg-[#111726] p-1 rounded-xl border border-white/5">
          <button
            onClick={() => onViewModeChange('grid')}
            className={`p-1.5 rounded-lg transition-colors ${
              viewMode === 'grid'
                ? 'bg-indigo-600 text-white shadow-glow'
                : 'text-slate-400 hover:text-white'
            }`}
            title="Grid View"
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
          <button
            onClick={() => onViewModeChange('list')}
            className={`p-1.5 rounded-lg transition-colors ${
              viewMode === 'list'
                ? 'bg-indigo-600 text-white shadow-glow'
                : 'text-slate-400 hover:text-white'
            }`}
            title="Compact List View"
          >
            <List className="w-4 h-4" />
          </button>
        </div>

        {/* Portal Config Button */}
        <button
          onClick={onOpenSettings}
          className="flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-medium text-slate-200 glass-pill hover:border-indigo-500/40 hover:text-white transition-colors"
        >
          <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-400" />
          <span className="hidden sm:inline">Portal Setup</span>
        </button>

        {/* Clock */}
        <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/[0.03] border border-white/5 font-mono text-xs text-slate-300">
          <Clock className="w-3.5 h-3.5 text-cyan-400" />
          <span>{time}</span>
        </div>
      </div>
    </header>
  );
};
