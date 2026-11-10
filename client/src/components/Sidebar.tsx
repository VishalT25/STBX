import React from 'react';
import { PortalProfile, StalkerGenre } from '../types';
import {
  SlidersHorizontal,
  Folder,
  Radio,
  Bookmark,
  Clock3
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
  onOpenSettings
}) => {
  return (
    <aside className="w-64 bg-[#171b1a] border-r border-[#2b3331] flex flex-col h-screen select-none shrink-0 z-30">
      {/* Swiss Brand Header */}
      <div className="p-4 border-b border-[#2b3331] flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 bg-[#14b8a6] text-[#042f2e] flex items-center justify-center font-display font-bold text-xs rounded-sm">
            AU
          </div>
          <div>
            <div className="flex items-baseline gap-1.5">
              <span className="font-display font-bold text-sm tracking-tight text-[#e3e7e5]">AURA</span>
              <span className="font-mono text-[10px] text-[#8e9995]">IPTV/STB</span>
            </div>
            <p className="font-mono text-[9px] text-[#14b8a6] uppercase tracking-wider">Ministra Gateway</p>
          </div>
        </div>

        <button
          onClick={onOpenSettings}
          className="p-1.5 text-[#8e9995] hover:text-[#e3e7e5] hover:bg-[#222827] rounded-sm transition-colors duration-150"
          title="Hardware & Portal Configuration"
        >
          <SlidersHorizontal className="w-4 h-4" />
        </button>
      </div>

      {/* Hardware Profile Module */}
      <div className="p-3 border-b border-[#2b3331] bg-[#141817]">
        <div
          onClick={onOpenSettings}
          className="p-2 border border-[#2b3331] bg-[#181d1c] hover:border-[#3d4744] cursor-pointer transition-colors duration-150 rounded-sm"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-[#e3e7e5] truncate max-w-[130px]">
              {activeProfile.name}
            </span>
            <span className="inline-flex items-center gap-1 font-mono text-[9px] font-medium text-[#14b8a6]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#14b8a6]"></span>
              {activeProfile.isDemo ? 'SIMULATION' : 'ONLINE'}
            </span>
          </div>

          <div className="mt-1 font-mono text-[10px] text-[#8e9995] flex items-center justify-between">
            <span>MAC: {activeProfile.macAddress}</span>
          </div>
        </div>
      </div>

      {/* Primary Navigation Views */}
      <div className="p-2 border-b border-[#2b3331]">
        <div className="space-y-0.5">
          <button
            onClick={() => {
              onSelectViewFilter('all');
              onSelectGenre('all');
            }}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs font-medium rounded-sm transition-colors duration-150 ${
              viewFilter === 'all' && selectedGenreId === 'all'
                ? 'bg-[#14b8a6] text-[#042f2e] font-semibold'
                : 'text-[#c2cbc8] hover:bg-[#222827] hover:text-[#e3e7e5]'
            }`}
          >
            <div className="flex items-center gap-2">
              <Radio className="w-3.5 h-3.5" />
              <span>Directory</span>
            </div>
            <span className="font-mono text-[10px] tabular-nums opacity-80">{channelCount}</span>
          </button>

          <button
            onClick={() => onSelectViewFilter('favorites')}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs font-medium rounded-sm transition-colors duration-150 ${
              viewFilter === 'favorites'
                ? 'bg-[#14b8a6] text-[#042f2e] font-semibold'
                : 'text-[#c2cbc8] hover:bg-[#222827] hover:text-[#e3e7e5]'
            }`}
          >
            <div className="flex items-center gap-2">
              <Bookmark className="w-3.5 h-3.5" />
              <span>Bookmarked</span>
            </div>
            <span className="font-mono text-[10px] tabular-nums opacity-80">{favoriteCount}</span>
          </button>

          <button
            onClick={() => onSelectViewFilter('recent')}
            className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs font-medium rounded-sm transition-colors duration-150 ${
              viewFilter === 'recent'
                ? 'bg-[#14b8a6] text-[#042f2e] font-semibold'
                : 'text-[#c2cbc8] hover:bg-[#222827] hover:text-[#e3e7e5]'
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
      <div className="px-3 pt-3 pb-1 flex items-center justify-between text-[10px] font-mono uppercase tracking-wider text-[#8e9995]">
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
              }}
              className={`w-full flex items-center justify-between px-2.5 py-1.5 text-xs rounded-sm transition-colors duration-150 ${
                isSelected
                  ? 'bg-[#222827] text-[#14b8a6] border-l-2 border-[#14b8a6] font-medium'
                  : 'text-[#8e9995] hover:bg-[#1d2221] hover:text-[#e3e7e5]'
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
      <div className="p-3 border-t border-[#2b3331] font-mono text-[10px] text-[#8e9995] flex items-center justify-between">
        <span>STB: MAG250</span>
        <span className="text-[#14b8a6]">STANDBY READY</span>
      </div>
    </aside>
  );
};
