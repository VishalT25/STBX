import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  Type,
  Palette,
  Sliders,
  Globe,
  Upload,
  Check,
  Search,
  Sparkles,
  RefreshCw,
  Clock,
  ArrowUp,
  ArrowDown
} from 'lucide-react';
import { SubtitleStyle, SubtitleTrack } from '../types';
import { StalkerApi } from '../services/api';
import { parseSubtitleCues, convertSrtToVtt } from '../utils/subtitleEngine';

interface SubtitleCustomizerModalProps {
  isOpen: boolean;
  onClose: () => void;
  style: SubtitleStyle;
  onStyleChange: (newStyle: SubtitleStyle) => void;
  mediaTitle?: string;
  seasonNumber?: number;
  episodeNumber?: number;
  imdbId?: string;
  initialTab?: 'style' | 'search' | 'upload';
  onAddTrack?: (track: SubtitleTrack) => void;
}

export const SubtitleCustomizerModal: React.FC<SubtitleCustomizerModalProps> = ({
  isOpen,
  onClose,
  style,
  onStyleChange,
  mediaTitle = '',
  seasonNumber,
  episodeNumber,
  imdbId,
  initialTab = 'style',
  onAddTrack,
}) => {
  const [activeTab, setActiveTab] = useState<'style' | 'search' | 'upload'>(initialTab);

  // Search state
  const [searchQuery, setSearchQuery] = useState(mediaTitle);
  const [selectedLanguage, setSelectedLanguage] = useState('en');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [appliedSubtitleId, setAppliedSubtitleId] = useState<string | null>(null);
  const [downloadingSubId, setDownloadingSubId] = useState<string | null>(null);
  const [pastedText, setPastedText] = useState('');
  const [pasteSuccess, setPasteSuccess] = useState(false);

  // Sync state
  const [syncSeconds, setSyncSeconds] = useState(style.syncOffsetSec || 0);

  // Sync initial tab when reopened
  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  // If mediaTitle changes, update query
  useEffect(() => {
    if (mediaTitle && !searchQuery) {
      setSearchQuery(mediaTitle);
    }
  }, [mediaTitle]);

  // Auto trigger search if opening search tab with empty results
  useEffect(() => {
    if (isOpen && activeTab === 'search' && searchResults.length === 0 && (searchQuery.trim() || imdbId)) {
      handleSearchSubtitles();
    }
  }, [isOpen, activeTab]);

  // Close on Escape key
  React.useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleUpdate = (partial: Partial<SubtitleStyle>) => {
    const updated = { ...style, ...partial };
    onStyleChange(updated);
  };

  const adjustSync = (delta: number) => {
    const next = Math.round((syncSeconds + delta) * 10) / 10;
    const clamped = Math.min(10, Math.max(-10, next));
    setSyncSeconds(clamped);
    handleUpdate({ syncOffsetSec: clamped });
  };

  const handleSearchSubtitles = async () => {
    if (!searchQuery.trim() && !imdbId) return;
    setIsSearching(true);
    try {
      const results = await StalkerApi.searchOnlineSubtitles(
        searchQuery,
        seasonNumber,
        episodeNumber,
        [selectedLanguage],
        imdbId
      );
      setSearchResults(results);
    } catch (err) {
      console.error('Subtitle search error:', err);
    } finally {
      setIsSearching(false);
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (!content) return;

      let vttContent = content;
      if (file.name.endsWith('.srt') || !content.trim().startsWith('WEBVTT')) {
        vttContent = convertSrtToVtt(content);
      }

      const cues = parseSubtitleCues(vttContent);
      const blob = new Blob([vttContent], { type: 'text/vtt' });
      const url = URL.createObjectURL(blob);

      if (onAddTrack) {
        onAddTrack({
          id: Date.now(),
          lang: 'custom',
          label: file.name.replace(/\.(srt|vtt)$/i, ''),
          fileUrl: url,
          vttContent,
          cues,
          isExternal: true,
        });
      }
      onClose();
    };
    reader.readAsText(file);
  };

  const handleApplyPastedText = () => {
    if (!pastedText.trim()) return;
    let vttContent = pastedText.trim();
    if (!vttContent.startsWith('WEBVTT')) {
      vttContent = convertSrtToVtt(vttContent);
    }
    const cues = parseSubtitleCues(vttContent);
    const blob = new Blob([vttContent], { type: 'text/vtt' });
    const url = URL.createObjectURL(blob);

    if (onAddTrack) {
      onAddTrack({
        id: Date.now(),
        lang: 'custom',
        label: 'Pasted Subtitles',
        fileUrl: url,
        vttContent,
        cues,
        isExternal: true,
      });
    }
    setPasteSuccess(true);
    setTimeout(() => {
      onClose();
    }, 400);
  };

  const handleApplyOnlineSub = async (sub: any) => {
    setDownloadingSubId(sub.id);
    let vttContent = sub.vttContent;
    let vttUrl = sub.downloadUrl;

    if (!vttContent && sub.downloadUrl) {
      try {
        const downloaded = await StalkerApi.downloadOnlineSubtitle(sub.downloadUrl);
        if (downloaded) {
          vttContent = downloaded;
        }
      } catch (err) {
        console.error('Failed to download full subtitle:', err);
      }
    }

    if (vttContent) {
      if (!vttContent.trim().startsWith('WEBVTT')) {
        vttContent = convertSrtToVtt(vttContent);
      }
      const blob = new Blob([vttContent], { type: 'text/vtt' });
      vttUrl = URL.createObjectURL(blob);
    }

    const cues = vttContent ? parseSubtitleCues(vttContent) : undefined;
    setAppliedSubtitleId(sub.id);
    setDownloadingSubId(null);

    if (onAddTrack && (vttContent || vttUrl)) {
      onAddTrack({
        id: Date.now(),
        lang: sub.langCode || 'en',
        label: `${sub.lang || 'English'} [CC] (OpenSubtitles)`,
        fileUrl: vttUrl,
        vttContent,
        cues,
        isExternal: true,
      });
    }

    setTimeout(() => {
      onClose();
    }, 400);
  };

  if (!isOpen) return null;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="subtitle-modal-title"
      onClick={onClose}
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl animate-in fade-in"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-[#121114] border border-white/[0.12] rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08] bg-white/[0.02]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center text-white shadow-sm">
              <Type className="w-4 h-4" />
            </div>
            <div>
              <h2 id="subtitle-modal-title" className="text-base font-semibold text-white tracking-tight">
                Subtitle Settings
              </h2>
              <p className="text-xs text-white/50">Custom appearance, timing sync & online subtitles</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close subtitle settings"
            className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10 focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex px-6 pt-3 border-b border-white/[0.06] bg-[#121114]">
          <button
            onClick={() => setActiveTab('style')}
            className={`pb-2.5 px-3 text-xs font-medium border-b-2 transition-colors flex items-center gap-2 focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none ${
              activeTab === 'style'
                ? 'border-white text-white'
                : 'border-transparent text-white/50 hover:text-white/80'
            }`}
          >
            <Palette className="w-3.5 h-3.5" />
            Style & Placement
          </button>
          <button
            onClick={() => setActiveTab('search')}
            className={`pb-2.5 px-3 text-xs font-medium border-b-2 transition-colors flex items-center gap-2 focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none ${
              activeTab === 'search'
                ? 'border-white text-white'
                : 'border-transparent text-white/50 hover:text-white/80'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            Search Online
          </button>
          <button
            onClick={() => setActiveTab('upload')}
            className={`pb-2.5 px-3 text-xs font-medium border-b-2 transition-colors flex items-center gap-2 focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none ${
              activeTab === 'upload'
                ? 'border-white text-white'
                : 'border-transparent text-white/50 hover:text-white/80'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            Upload File
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-6 overflow-y-auto space-y-6 flex-1">
          {activeTab === 'style' && (
            <>
              {/* Live Preview Box */}
              <div className="relative h-28 rounded-xl overflow-hidden bg-gradient-to-b from-[#1b2230] to-[#0c0d12] border border-white/10 flex items-center justify-center p-4">
                <div className="absolute top-2 left-2 text-[10px] uppercase tracking-wider font-semibold text-white/40">
                  Live Preview
                </div>
                {/* Subtitle element positioned */}
                <div
                  className={`transition-all duration-200 ${
                    style.position === 'top'
                      ? 'absolute top-6'
                      : style.position === 'raised'
                      ? 'absolute bottom-10'
                      : 'absolute bottom-3'
                  }`}
                >
                  <span
                    className={`font-semibold tracking-wide transition-all ${
                      style.color === 'yellow'
                        ? 'text-[#facc15]'
                        : style.color === 'cyan'
                        ? 'text-[#22d3ee]'
                        : style.color === 'green'
                        ? 'text-[#4ade80]'
                        : 'text-white'
                    } ${
                      style.size === 'sm'
                        ? 'text-xs'
                        : style.size === 'lg'
                        ? 'text-base'
                        : style.size === 'xl'
                        ? 'text-lg'
                        : 'text-sm'
                    } ${
                      style.background === 'pill'
                        ? 'bg-black/75 px-3 py-1 rounded-full backdrop-blur-sm'
                        : style.background === 'box'
                        ? 'bg-black/90 px-3 py-1 rounded-md'
                        : 'drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]'
                    }`}
                  >
                    Experience cinematic streaming with STBX.
                  </span>
                </div>
              </div>

              {/* Text Color Selection */}
              <div>
                <label className="text-xs font-medium text-white/70 block mb-2">Text Color</label>
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { id: 'white', label: 'White', color: '#ffffff', hex: 'bg-white' },
                    { id: 'yellow', label: 'Yellow', color: '#facc15', hex: 'bg-[#facc15]' },
                    { id: 'cyan', label: 'Cyan', color: '#22d3ee', hex: 'bg-[#22d3ee]' },
                    { id: 'green', label: 'Green', color: '#4ade80', hex: 'bg-[#4ade80]' },
                  ].map((c) => (
                    <button
                      key={c.id}
                      onClick={() => handleUpdate({ color: c.id as any })}
                      aria-label={`Select ${c.label} text color`}
                      className={`flex items-center gap-2 p-2.5 rounded-xl border transition-all focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none ${
                        style.color === c.id
                          ? 'border-white bg-white/10 ring-1 ring-white/50'
                          : 'border-white/[0.08] bg-white/[0.03] hover:bg-white/[0.06]'
                      }`}
                    >
                      <span className={`w-4 h-4 rounded-full ${c.hex} shadow-sm shrink-0`} />
                      <span className="text-xs font-medium text-white">{c.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Font Size & Position Row */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Font Size */}
                <div>
                  <label className="text-xs font-medium text-white/70 block mb-2">Font Size</label>
                  <div className="grid grid-cols-4 gap-1.5 p-1 bg-white/[0.04] rounded-xl border border-white/[0.08]">
                    {(['sm', 'md', 'lg', 'xl'] as const).map((s) => (
                      <button
                        key={s}
                        onClick={() => handleUpdate({ size: s })}
                        aria-label={`Select font size ${s.toUpperCase()}`}
                        className={`py-1.5 text-xs font-medium rounded-lg uppercase transition-colors focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none ${
                          style.size === s
                            ? 'bg-white/20 text-white font-semibold'
                            : 'text-white/50 hover:text-white'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Placement */}
                <div>
                  <label className="text-xs font-medium text-white/70 block mb-2">Placement</label>
                  <div className="grid grid-cols-3 gap-1.5 p-1 bg-white/[0.04] rounded-xl border border-white/[0.08]">
                    {[
                      { id: 'bottom', label: 'Bottom' },
                      { id: 'raised', label: 'Raised' },
                      { id: 'top', label: 'Top' },
                    ].map((p) => (
                      <button
                        key={p.id}
                        onClick={() => handleUpdate({ position: p.id as any })}
                        aria-label={`Set subtitle placement to ${p.label}`}
                        className={`py-1.5 text-xs font-medium rounded-lg transition-colors focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none ${
                          style.position === p.id
                            ? 'bg-white/20 text-white font-semibold'
                            : 'text-white/50 hover:text-white'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Background Style */}
              <div>
                <label className="text-xs font-medium text-white/70 block mb-2">Background Box</label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { id: 'none', label: 'None (Shadow only)' },
                    { id: 'pill', label: 'Frosted Pill' },
                    { id: 'box', label: 'Solid Box' },
                  ].map((bg) => (
                    <button
                      key={bg.id}
                      onClick={() => handleUpdate({ background: bg.id as any })}
                      aria-label={`Set subtitle background to ${bg.label}`}
                      className={`p-2.5 text-xs font-medium rounded-xl border text-center transition-all focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none ${
                        style.background === bg.id
                          ? 'border-white bg-white/10 ring-1 ring-white/50 text-white font-semibold'
                          : 'border-white/[0.08] bg-white/[0.03] text-white/60 hover:bg-white/[0.06]'
                      }`}
                    >
                      {bg.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Audio/Subtitle Sync Offset */}
              <div className="pt-2 border-t border-white/[0.08]">
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-white/60" />
                    <span className="text-xs font-medium text-white/80">Timing Sync Offset</span>
                  </div>
                  <span className="text-xs font-mono font-semibold text-white">
                    {syncSeconds > 0 ? `+${syncSeconds.toFixed(1)}s` : `${syncSeconds.toFixed(1)}s`}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => adjustSync(-1.0)}
                    aria-label="Subtract 1 second from subtitle timing"
                    className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white/80 focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none"
                  >
                    -1.0s
                  </button>
                  <button
                    onClick={() => adjustSync(-0.2)}
                    aria-label="Subtract 0.2 seconds from subtitle timing"
                    className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white/80 focus-visible:ring-2 focus-visible:ring-white/40 focus-visible:outline-none"
                  >
                    -0.2s
                  </button>
                  <div className="flex-1 flex items-center px-2">
                    <input
                      type="range"
                      min="-5"
                      max="5"
                      step="0.1"
                      value={syncSeconds}
                      aria-label="Subtitle timing sync offset in seconds"
                      aria-valuemin={-5}
                      aria-valuemax={5}
                      aria-valuenow={syncSeconds}
                      onChange={(e) => {
                        const val = parseFloat(e.target.value);
                        setSyncSeconds(val);
                        handleUpdate({ syncOffsetSec: val });
                      }}
                      className="w-full accent-white h-1.5 bg-white/20 rounded-lg cursor-pointer"
                    />
                  </div>
                  <button
                    onClick={() => adjustSync(0.2)}
                    className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white/80"
                  >
                    +0.2s
                  </button>
                  <button
                    onClick={() => adjustSync(1.0)}
                    className="px-2.5 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-xs font-medium text-white/80"
                  >
                    +1.0s
                  </button>
                  <button
                    onClick={() => {
                      setSyncSeconds(0);
                      handleUpdate({ syncOffsetSec: 0 });
                    }}
                    className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-white/40 hover:text-white"
                    title="Reset to 0s"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </>
          )}

          {activeTab === 'search' && (
            <div className="space-y-4">
              <div className="flex gap-2">
                <div className="flex-1 relative">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && handleSearchSubtitles()}
                    placeholder="Search movie or series title..."
                    className="w-full pl-9 pr-3 py-2 bg-white/[0.05] border border-white/10 rounded-xl text-xs text-white placeholder-white/30 focus:outline-none focus:border-white/30"
                  />
                </div>
                <select
                  value={selectedLanguage}
                  aria-label="Filter subtitle search by language"
                  onChange={(e) => setSelectedLanguage(e.target.value)}
                  className="bg-[#1c1b23] border border-white/10 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-white/30 cursor-pointer"
                >
                  <option value="en">🇺🇸 English</option>
                  <option value="es">🇪🇸 Spanish</option>
                  <option value="fr">🇫🇷 French</option>
                  <option value="de">🇩🇪 German</option>
                  <option value="it">🇮🇹 Italian</option>
                  <option value="pt">🇵🇹 Portuguese</option>
                  <option value="ar">🇸🇦 Arabic</option>
                  <option value="hi">🇮🇳 Hindi</option>
                  <option value="ta">🇮🇳 Tamil</option>
                  <option value="te">🇮🇳 Telugu</option>
                  <option value="ru">🇷🇺 Russian</option>
                  <option value="tr">🇹🇷 Turkish</option>
                  <option value="ja">🇯🇵 Japanese</option>
                  <option value="ko">🇰🇷 Korean</option>
                  <option value="zh">🇨🇳 Chinese</option>
                </select>
                <button
                  onClick={handleSearchSubtitles}
                  disabled={isSearching}
                  className="px-4 py-2 bg-white text-black font-semibold rounded-xl text-xs hover:bg-white/90 transition-colors flex items-center gap-1.5 disabled:opacity-50"
                >
                  {isSearching ? (
                    <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Globe className="w-3.5 h-3.5" />
                  )}
                  Search
                </button>
              </div>

              {/* Subtitle results list */}
              <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                {searchResults.length === 0 ? (
                  <div className="text-center py-8 text-white/40 text-xs">
                    {isSearching ? 'Searching online repositories...' : 'Search for subtitles from OpenSubtitles'}
                  </div>
                ) : (
                  searchResults.map((sub) => (
                    <div
                      key={sub.id}
                      className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] hover:bg-white/[0.06] flex items-center justify-between transition-colors"
                    >
                      <div className="flex flex-col gap-0.5 max-w-[70%]">
                        <span className="text-xs font-medium text-white truncate">{sub.name}</span>
                        <div className="flex items-center gap-2 text-[10px] text-white/50">
                          <span className="px-1.5 py-0.5 rounded bg-white/10 text-white/70">
                            {sub.lang}
                          </span>
                          <span>{sub.source}</span>
                        </div>
                      </div>
                      <button
                        onClick={() => handleApplyOnlineSub(sub)}
                        disabled={downloadingSubId === sub.id}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                          appliedSubtitleId === sub.id
                            ? 'bg-emerald-600 text-white'
                            : 'bg-white/10 hover:bg-white/20 text-white disabled:opacity-50'
                        }`}
                      >
                        {downloadingSubId === sub.id ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" /> Downloading…
                          </>
                        ) : appliedSubtitleId === sub.id ? (
                          <>
                            <Check className="w-3.5 h-3.5" /> Applied
                          </>
                        ) : (
                          'Load & Apply'
                        )}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {activeTab === 'upload' && (
            <div className="space-y-4">
              <label
                htmlFor="subtitle-file-upload"
                className="flex flex-col items-center justify-center p-8 border-2 border-dashed border-white/15 hover:border-white/30 rounded-2xl cursor-pointer bg-white/[0.02] hover:bg-white/[0.04] transition-all group"
              >
                <div className="w-12 h-12 rounded-2xl bg-white/10 flex items-center justify-center text-white/70 group-hover:scale-110 transition-transform mb-3">
                  <Upload className="w-6 h-6" />
                </div>
                <span className="text-sm font-semibold text-white">Choose a subtitle file</span>
                <span className="text-xs text-white/40 mt-1">Supports .srt and .vtt formats</span>
                <input
                  id="subtitle-file-upload"
                  type="file"
                  accept=".srt,.vtt"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>

              <div className="pt-2 border-t border-white/[0.08]">
                <label className="text-xs font-medium text-white/70 block mb-2">
                  Or Paste Subtitle Text (SRT / WebVTT)
                </label>
                <textarea
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                  placeholder="Paste subtitle content (e.g. 1&#10;00:00:10,000 --> 00:00:15,000&#10;Hello world)..."
                  rows={4}
                  className="w-full p-2.5 bg-white/[0.04] border border-white/10 rounded-xl text-xs font-mono text-white placeholder-white/30 focus:outline-none focus:border-white/30 resize-none"
                />
                <div className="flex justify-end mt-2">
                  <button
                    onClick={handleApplyPastedText}
                    disabled={!pastedText.trim()}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all ${
                      pasteSuccess
                        ? 'bg-emerald-600 text-white'
                        : 'bg-white/15 hover:bg-white/25 text-white disabled:opacity-40'
                    }`}
                  >
                    {pasteSuccess ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Applied
                      </>
                    ) : (
                      'Load Pasted Subtitles'
                    )}
                  </button>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-white/[0.03] border border-white/[0.06] text-xs text-white/60 space-y-1">
                <p className="font-semibold text-white/80">Local Subtitle Tip:</p>
                <p>Downloaded subtitle files from your device are automatically parsed and timed for instant playback without needing an internet connection.</p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end px-6 py-3 border-t border-white/[0.08] bg-[#1a1921]/40">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-white text-black font-semibold rounded-xl text-xs hover:bg-white/90 transition-colors"
          >
            Done
          </button>
        </div>
      </motion.div>
    </div>,
    (typeof document !== 'undefined' ? (document.fullscreenElement || document.body) : null) as HTMLElement
  );
};
