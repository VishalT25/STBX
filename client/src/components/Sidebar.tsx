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
        className={`fixed md:static inset-y-0 left-0 z-40 w-64 bg-[#181a19] border-r border-[#2b2e2d] flex flex-col h-screen select-none shrink-0 transition-transform duration-200 ease-in-out md:translate-x-0 ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div className="p-4 border-b border-[#2b2e2d] flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-7 h-7 bg-[#f59e0b] text-[#1c1404] flex items-center justify-center font-display font-bold text-xs rounded-sm shadow-sm">
              AU
            </div>
            <div>
              <div className="flex items-baseline gap-1.5">
                <span className="font-display font-bold text-sm tracking-tight text-[#e8eae8]">AURA</span>
                <span className="font-mono text-[10px] text-[#929895]">IPTV/STB</span>
              </div>
              <p className="font-mono text-[9px] text-[#f59e0b] uppercase tracking-wider">Ministra Gateway</p>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={onOpenSettings}
              className="p-1.5 text-[#929895] hover:text-[#e8eae8] hover:bg-[#242726] rounded-sm transition-colors duration-150"
              title="Hardware & Portal Configuration"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
            {onMobileClose && (
              <button
                onClick={onMobileClose}
                className="p-1.5 text-[#929895] hover:text-[#e8eae8] md:hidden rounded-sm"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Hardware Profile Module */}
        <div className="p-3 border-b border-[#2b2e2d] bg-[#151716]">
          <div
            onClick={onOpenSettings}
            className="p-2 border border-[#2b2e2d] bg-[#1a1c1b] hover:border-[#3d4240] cursor-pointer transition-colors duration-150 rounded-sm"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#e8eae8] truncate max-w-[130px]">
                {activeProfile.name}
              </span>
              <span className="inline-flex items-center gap-1 font-mono text-[9px] font-medium text-[#f59e0b]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#f59e0b]"></span>
                {activeProfile.isDemo ? 'SIMULATION' : 'ONLINE'}
              </span>
            </div>

            <div className="mt-1 font-mono text-[10px] text-[#929895] flex items-center justify-between">
              <span>MAC: {activeProfile.macAddress}</span>
            </div>
          </div>
        </div>

        {/* Primary Navigation Views */}
        <div className="p-2 border-b border-[#2b2e2d]">
          <div className="space-y-0.5">
            <button
              onClick={() => {
                onSelectViewFilter('all');
                onSelectGenre('all');
                onMobileClose?.();
              }}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs font-medium rounded-sm transition-colors duration-150 ${
                viewFilter === 'all' && selectedGenreId === 'all'
                  ? 'bg-[#f59e0b] text-[#1c1404] font-semibold'
                  : 'text-[#c8cdc9] hover:bg-[#242726] hover:text-[#e8eae8]'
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
                  ? 'bg-[#f59e0b] text-[#1c1404] font-semibold'
                  : 'text-[#c8cdc9] hover:bg-[#242726] hover:text-[#e8eae8]'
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
                  ? 'bg-[#f59e0b] text-[#1c1404] font-semibold'
                  : 'text-[#c8cdc9] hover:bg-[#242726] hover:text-[#e8eae8]'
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
        <div className="px-3 pt-3 pb-1 flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[#929895]">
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
                    ? 'bg-[#242726] text-[#f59e0b] border-l-2 border-[#f59e0b] font-medium'
                    : 'text-[#929895] hover:bg-[#1e201f] hover:text-[#e8eae8]'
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
        <div className="p-3 border-t border-[#2b2e2d] font-mono text-[10px] text-[#929895] flex items-center justify-between">
          <span>STB: MAG250</span>
          <span className="text-[#f59e0b]">STANDBY READY</span>
        </div>
      </aside>
    </>
  );
};
