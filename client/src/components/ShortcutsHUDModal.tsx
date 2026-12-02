import React from 'react';
import { createPortal } from 'react-dom';
import { motion } from 'framer-motion';
import { X, Command, Play, Maximize, Volume2, Subtitles, RotateCcw, Search, Moon, Radio } from 'lucide-react';

interface ShortcutsHUDModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface ShortcutItem {
  keys: string[];
  label: string;
  category: 'Playback' | 'Navigation' | 'Controls';
  icon: React.ReactNode;
}

export const ShortcutsHUDModal: React.FC<ShortcutsHUDModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const shortcuts: ShortcutItem[] = [
    {
      keys: ['Space'],
      label: 'Play / Pause Video',
      category: 'Playback',
      icon: <Play className="w-3.5 h-3.5" />
    },
    {
      keys: ['←', '→'],
      label: 'Seek 10 Seconds Backward / Forward',
      category: 'Playback',
      icon: <RotateCcw className="w-3.5 h-3.5" />
    },
    {
      keys: ['F'],
      label: 'Toggle Fullscreen',
      category: 'Playback',
      icon: <Maximize className="w-3.5 h-3.5" />
    },
    {
      keys: ['M'],
      label: 'Mute / Unmute Audio',
      category: 'Playback',
      icon: <Volume2 className="w-3.5 h-3.5" />
    },
    {
      keys: ['C'],
      label: 'Toggle Subtitles / Captions',
      category: 'Controls',
      icon: <Subtitles className="w-3.5 h-3.5" />
    },
    {
      keys: ['Tab'],
      label: 'Recall / Jump to Previous Channel',
      category: 'Navigation',
      icon: <Radio className="w-3.5 h-3.5" />
    },
    {
      keys: ['[', ']'],
      label: 'Previous / Next Live Channel',
      category: 'Navigation',
      icon: <Radio className="w-3.5 h-3.5" />
    },
    {
      keys: ['/'],
      label: 'Focus Universal Search',
      category: 'Navigation',
      icon: <Search className="w-3.5 h-3.5" />
    },
    {
      keys: ['S'],
      label: 'Open Sleep Timer',
      category: 'Controls',
      icon: <Moon className="w-3.5 h-3.5" />
    },
    {
      keys: ['?'],
      label: 'Toggle Keyboard Shortcuts HUD',
      category: 'Controls',
      icon: <Command className="w-3.5 h-3.5" />
    },
    {
      keys: ['Esc'],
      label: 'Dismiss Modal / Popover',
      category: 'Navigation',
      icon: <X className="w-3.5 h-3.5" />
    }
  ];

  const categories = ['Playback', 'Navigation', 'Controls'] as const;

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="shortcuts-title"
      onClick={onClose}
      className="fixed inset-0 z-[9999] flex items-center justify-center p-4 bg-black/80 backdrop-blur-xl animate-in fade-in"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.95, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.95, y: 10 }}
        transition={{ duration: 0.2, ease: 'easeOut' }}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-[#141317]/95 border border-white/[0.12] rounded-3xl shadow-[0_32px_64px_rgba(0,0,0,0.85)] overflow-hidden flex flex-col"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/[0.08] bg-white/[0.02]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-white/[0.08] flex items-center justify-center text-white shadow-sm">
              <Command className="w-4 h-4" />
            </div>
            <div>
              <h2 id="shortcuts-title" className="text-sm font-semibold text-white tracking-tight">
                Keyboard Shortcuts
              </h2>
              <p className="text-[11px] text-white/50">Instant hotkeys for desktop & living room control</p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close shortcuts dialog"
            className="p-1.5 rounded-lg text-white/50 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Shortcuts Content */}
        <div className="p-6 space-y-5 max-h-[70vh] overflow-y-auto">
          {categories.map((category) => {
            const group = shortcuts.filter((s) => s.category === category);
            return (
              <div key={category} className="space-y-2">
                <span className="text-[10px] font-semibold uppercase tracking-wider text-white/40 block px-1">
                  {category}
                </span>
                <div className="space-y-1.5 bg-white/[0.02] border border-white/[0.06] rounded-2xl p-2">
                  {group.map((item, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between px-3 py-1.5 rounded-xl hover:bg-white/[0.04] transition-colors"
                    >
                      <div className="flex items-center gap-2.5 text-xs text-white/80">
                        <span className="text-white/40">{item.icon}</span>
                        <span>{item.label}</span>
                      </div>
                      <div className="flex items-center gap-1 shrink-0 ml-3">
                        {item.keys.map((k, kIdx) => (
                          <kbd
                            key={kIdx}
                            className="px-2 py-0.5 rounded-md bg-white/[0.08] border border-white/[0.12] text-[10px] font-mono font-semibold text-white/90 shadow-sm min-w-[24px] text-center"
                          >
                            {k}
                          </kbd>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3 border-t border-white/[0.08] bg-[#1a1921]/40 text-xs text-white/50">
          <span>Press <kbd className="px-1.5 py-0.5 rounded bg-white/10 text-white font-mono text-[10px]">?</kbd> anywhere to toggle this guide</span>
          <button
            onClick={onClose}
            className="px-3.5 py-1.5 bg-white text-black font-semibold rounded-xl text-xs hover:bg-white/90 transition-colors"
          >
            Done
          </button>
        </div>
      </motion.div>
    </div>,
    (typeof document !== 'undefined' ? (document.fullscreenElement || document.body) : null) as HTMLElement
  );
};
