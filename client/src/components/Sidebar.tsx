import React from 'react';
import {
  PortalProfile,
  StalkerGenre
} from '../types';
import {
  Tv,
  Heart,
  History,
  Layers,
  Settings,
  Sparkles,
  ChevronRight,
  ShieldCheck,
  Flame,
  Film,
  Trophy,
  Globe,
  Music,
  Smile,
  Compass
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
  const getGenreIcon = (alias: string) => {
    switch (alias) {
      case 'news':
        return <Globe className="w-4 h-4 text-cyan-400" />;
      case 'sports':
        return <Trophy className="w-4 h-4 text-emerald-400" />;
      case 'movies':
        return <Film className="w-4 h-4 text-indigo-400" />;
      case 'documentary':
        return <Compass className="w-4 h-4 text-amber-400" />;
      case 'music':
        return <Music className="w-4 h-4 text-pink-400" />;
      case 'kids':
        return <Smile className="w-4 h-4 text-yellow-400" />;
      case 'uhd':
        return <Flame className="w-4 h-4 text-purple-400" />;
      default:
        return <Layers className="w-4 h-4 text-slate-400" />;
    }
  };

  return (
    <aside className="w-72 bg-[#0A0E17]/95 border-r border-white/5 flex flex-col h-screen select-none shrink-0 z-30">
      {/* Brand Header */}
      <div className="p-5 flex items-center justify-between border-b border-white/5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-500 via-indigo-600 to-cyan-500 flex items-center justify-center shadow-glow">
            <Tv className="w-5 h-5 text-white" />
          </div>
          <div>
            <div className="flex items-center gap-1.5">
              <span className="font-extrabold text-base tracking-wider text-white">AURA</span>
              <span className="text-xs font-semibold px-1.5 py-0.2 rounded bg-indigo-500/20 text-indigo-400 border border-indigo-500/30">
                IPTV
              </span>
            </div>
            <p className="text-[10px] text-slate-400 font-mono">Stalker & Ministra Engine</p>
          </div>
        </div>

        <button
          onClick={onOpenSettings}
          className="p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/5 transition-colors"
          title="Portal & Hardware Settings"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>

      {/* Active Profile Card */}
      <div className="px-4 py-3 border-b border-white/5">
        <div
          onClick={onOpenSettings}
          className="p-3 rounded-xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/5 cursor-pointer transition-colors group"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              <span className="text-xs font-semibold text-slate-200 group-hover:text-white truncate max-w-[150px]">
                {activeProfile.name}
              </span>
            </div>
            <span className="text-[10px] font-mono text-indigo-400 px-1.5 py-0.5 rounded bg-indigo-500/10">
              {activeProfile.isDemo ? 'DEMO' : 'LIVE'}
            </span>
          </div>

          <div className="mt-2 flex items-center justify-between text-[11px] font-mono text-slate-500">
            <span className="flex items-center gap-1 truncate max-w-[180px]">
              <ShieldCheck className="w-3.5 h-3.5 text-indigo-400" />
              {activeProfile.macAddress}
            </span>
            <ChevronRight className="w-3.5 h-3.5 text-slate-600 group-hover:text-slate-300 transition-transform group-hover:translate-x-0.5" />
          </div>
        </div>
      </div>

      {/* Main Navigation Views */}
      <div className="p-3 space-y-1">
        <button
          onClick={() => {
            onSelectViewFilter('all');
            onSelectGenre('all');
          }}
          className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
            viewFilter === 'all' && selectedGenreId === 'all'
              ? 'bg-indigo-600 text-white shadow-glow'
              : 'text-slate-300 hover:text-white hover:bg-white/5'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Tv className="w-4 h-4" />
            <span>All Channels</span>
          </div>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/30 font-mono">
            {channelCount}
          </span>
        </button>

        <button
          onClick={() => onSelectViewFilter('favorites')}
          className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
            viewFilter === 'favorites'
              ? 'bg-rose-600/90 text-white shadow-glow'
              : 'text-slate-300 hover:text-white hover:bg-white/5'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Heart className="w-4 h-4 text-rose-400 fill-rose-500/30" />
            <span>Favorites</span>
          </div>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/30 font-mono">
            {favoriteCount}
          </span>
        </button>

        <button
          onClick={() => onSelectViewFilter('recent')}
          className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-medium transition-all ${
            viewFilter === 'recent'
              ? 'bg-indigo-600 text-white shadow-glow'
              : 'text-slate-300 hover:text-white hover:bg-white/5'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <History className="w-4 h-4 text-cyan-400" />
            <span>Recent History</span>
          </div>
          <span className="text-[11px] px-2 py-0.5 rounded-full bg-black/30 font-mono">
            {recentCount}
          </span>
        </button>
      </div>

      {/* Categories & Genres Section */}
      <div className="px-4 pt-3 pb-1 flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Categories
        </span>
        <span className="text-[10px] font-mono text-slate-600">{genres.length} Genres</span>
      </div>

      <div className="flex-1 overflow-y-auto px-3 py-1 space-y-1">
        {genres.map(genre => {
          const isSelected = viewFilter === 'all' && selectedGenreId === genre.id;
          return (
            <button
              key={genre.id}
              onClick={() => {
                onSelectViewFilter('all');
                onSelectGenre(genre.id);
              }}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium transition-colors ${
                isSelected
                  ? 'bg-white/10 text-white border border-indigo-500/40'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
              }`}
            >
              <div className="flex items-center gap-2.5 truncate">
                {getGenreIcon(genre.alias)}
                <span className="truncate">{genre.title}</span>
              </div>
              {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>}
            </button>
          );
        })}
      </div>

      {/* Footer Info */}
      <div className="p-4 border-t border-white/5 bg-black/20">
        <div className="flex items-center justify-between text-[11px] text-slate-400">
          <span className="flex items-center gap-1 text-indigo-400">
            <Sparkles className="w-3.5 h-3.5" />
            Ministra v5.x Compat
          </span>
          <span className="font-mono text-slate-600">v1.0.0</span>
        </div>
      </div>
    </aside>
  );
};
