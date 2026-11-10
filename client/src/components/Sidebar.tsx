import React from 'react';
import { PortalProfile, StalkerGenre } from '../types';
import {
  SlidersHorizontal,
  Folder,
  Radio,
  Bookmark,
  Clock3,
  X
} from 'lucide-react';

interface SidebarProps {
  profiles: PortalProfile[];
  activeProfile: PortalProfile;
  genres: StalkerGenre[];
  selectedGenreId: string;
  viewFilter: 'all' | 'favorites' | 'recent';
  favoriteCount: number;
  recentCount: number;
  channelCount: number;
  onSelectGenre: (genreId: string) => void;
  onSelectViewFilter: (filter: 'all' | 'favorites' | 'recent') => void;
  onOpenSettings: () => void;
  isMobileOpen?: boolean;
  onMobileClose?: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeProfile,
  genres,
  selectedGenreId,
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
  return (
    <>
      {/* Mobile Backdrop */}
      {isMobileOpen && (
        <div
          onClick={onMobileClose}
          className="fixed inset-0 z-40 bg-black/60 md:hidden"
        />
      )}

      <aside
        className={`fixed md:static inset-y-0 left-0 z-40 w-64 bg-[#191718] border-r border-[#30292b] flex flex-col h-screen select-none shrink-0 transition-transform duration-200 ease-in-out md:translate-x-0 ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div className="p-4 border-b border-[#30292b] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 bg-[#be123c] text-[#fff1f2] flex items-center justify-center font-display font-bold text-xs rounded-sm shadow-sm">
              AU
            </div>
            <div>
              <div className="flex items-baseline gap-1.5">
                <span className="font-display font-bold text-sm tracking-tight text-[#eae5e6]">AURA</span>
                <span className="font-mono text-[10px] text-[#9a8e91]">IPTV/STB</span>
              </div>
              <p className="font-mono text-[9px] text-[#fb7185] uppercase tracking-wider">Ministra Gateway</p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={onOpenSettings}
              className="p-1.5 text-[#9a8e91] hover:text-[#eae5e6] hover:bg-[#252123] rounded-sm transition-colors duration-150"
              title="Hardware & Portal Configuration"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
            {onMobileClose && (
              <button
                onClick={onMobileClose}
                className="p-1.5 text-[#9a8e91] hover:text-[#eae5e6] md:hidden rounded-sm"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Hardware Profile Module */}
        <div className="p-3 border-b border-[#30292b] bg-[#161415]">
          <div
            onClick={onOpenSettings}
            className="p-2 border border-[#30292b] bg-[#1d1a1b] hover:border-[#453a3d] cursor-pointer transition-colors duration-150 rounded-sm"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#eae5e6] truncate max-w-[130px]">
                {activeProfile.name}
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[9px] font-medium text-[#fb7185]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#be123c]"></span>
                {activeProfile.isDemo ? 'SIMULATION' : 'ONLINE'}
              </span>
            </div>

            <div className="mt-1 font-mono text-[10px] text-[#9a8e91] flex items-center justify-between">
              <span>MAC: {activeProfile.macAddress}</span>
            </div>
          </div>
        </div>

        {/* Primary Navigation Views */}
        <div className="p-2 border-b border-[#30292b]">
          <div className="space-y-0.5">
            <button
              onClick={() => {
                onSelectViewFilter('all');
                onSelectGenre('all');
                onMobileClose?.();
              }}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs font-medium rounded-sm transition-colors duration-150 ${
                viewFilter === 'all' && selectedGenreId === 'all'
                  ? 'bg-[#be123c] text-[#fff1f2] font-semibold'
                  : 'text-[#d4cbcd] hover:bg-[#252123] hover:text-[#eae5e6]'
              }`}
            >
              <div className="flex items-center gap-2">
                <Radio className="w-3.5 h-3.5" />
                <span>Directory</span>
              </div>
              <span className="font-mono text-[10px] tabular-nums opacity-80">{channelCount}</span>
            </button>

            <button
              onClick={() => {
                onSelectViewFilter('favorites');
                onMobileClose?.();
              }}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs font-medium rounded-sm transition-colors duration-150 ${
                viewFilter === 'favorites'
                  ? 'bg-[#be123c] text-[#fff1f2] font-semibold'
                  : 'text-[#d4cbcd] hover:bg-[#252123] hover:text-[#eae5e6]'
              }`}
            >
              <div className="flex items-center gap-2">
                <Bookmark className="w-3.5 h-3.5" />
                <span>Bookmarked</span>
              </div>
              <span className="font-mono text-[10px] tabular-nums opacity-80">{favoriteCount}</span>
            </button>

            <button
              onClick={() => {
                onSelectViewFilter('recent');
                onMobileClose?.();
              }}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs font-medium rounded-sm transition-colors duration-150 ${
                viewFilter === 'recent'
                  ? 'bg-[#be123c] text-[#fff1f2] font-semibold'
                  : 'text-[#d4cbcd] hover:bg-[#252123] hover:text-[#eae5e6]'
              }`}
            >
              <div className="flex items-center gap-2">
                <Clock3 className="w-3.5 h-3.5" />
                <span>History</span>
              </div>
              <span className="font-mono text-[10px] tabular-nums opacity-80">{recentCount}</span>
            </button>
          </div>
        </div>

        {/* Categories Header */}
        <div className="px-3 pt-3 pb-1 flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[#9a8e91]">
          <span>Index / Categories</span>
          <span>{genres.length}</span>
        </div>

        {/* Categories List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-0.5">
          {genres.map(genre => {
            const isSelected = viewFilter === 'all' && selectedGenreId === genre.id;
            return (
              <button
                key={genre.id}
                onClick={() => {
                  onSelectViewFilter('all');
                  onSelectGenre(genre.id);
                  onMobileClose?.();
                }}
                className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs rounded-sm transition-colors duration-150 ${
                  isSelected
                    ? 'bg-[#252123] text-[#fb7185] border-l-2 border-[#be123c] font-medium'
                    : 'text-[#9a8e91] hover:bg-[#1f1c1d] hover:text-[#eae5e6]'
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  <Folder className="w-3.5 h-3.5 shrink-0 opacity-60" />
                  <span className="truncate">{genre.title}</span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Swiss Telemetry Footer */}
        <div className="p-3 border-t border-[#30292b] font-mono text-[10px] text-[#9a8e91] flex items-center justify-between">
          <span>STB: MAG250</span>
          <span className="text-[#fb7185]">STANDBY READY</span>
        </div>
      </aside>
    </>
  );
};
