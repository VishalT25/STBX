import { useEffect } from 'react';

interface ShortcutHandlers {
  onTogglePlay?: () => void;
  onNextChannel?: () => void;
  onPrevChannel?: () => void;
  onRecallChannel?: () => void;
  onToggleFullscreen?: () => void;
  onToggleMute?: () => void;
  onToggleQuickDrawer?: () => void;
  onToggleEPG?: () => void;
  onToggleStats?: () => void;
  onSearchFocus?: () => void;
  onToggleShortcutsHUD?: () => void;
  onToggleSubtitles?: () => void;
  onToggleSleepTimer?: () => void;
}

export function useKeyboardShortcuts(handlers: ShortcutHandlers, enabled: boolean = true) {
  useEffect(() => {
    if (!enabled) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger shortcuts if user is typing in an input or textarea
      const target = e.target as HTMLElement;
      if (
        target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable
      ) {
        if (e.key === 'Escape') {
          target.blur();
        }
        return;
      }

      switch (e.key) {
        case 'Tab':
          e.preventDefault();
          handlers.onRecallChannel?.();
          break;
        case '?':
          e.preventDefault();
          handlers.onToggleShortcutsHUD?.();
          break;
        case ' ':
          e.preventDefault();
          handlers.onTogglePlay?.();
          break;
        case 'ArrowUp':
        case ']':
          e.preventDefault();
          handlers.onNextChannel?.();
          break;
        case 'ArrowDown':
        case '[':
          e.preventDefault();
          handlers.onPrevChannel?.();
          break;
        case 'f':
        case 'F':
          e.preventDefault();
          handlers.onToggleFullscreen?.();
          break;
        case 'm':
        case 'M':
          e.preventDefault();
          handlers.onToggleMute?.();
          break;
        case 'c':
        case 'C':
          e.preventDefault();
          handlers.onToggleSubtitles?.();
          break;
        case 'q':
        case 'Q':
          e.preventDefault();
          handlers.onToggleQuickDrawer?.();
          break;
        case 'e':
        case 'E':
          e.preventDefault();
          handlers.onToggleEPG?.();
          break;
        case 's':
        case 'S':
          e.preventDefault();
          handlers.onToggleSleepTimer?.();
          break;
        case '/':
          e.preventDefault();
          handlers.onSearchFocus?.();
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handlers, enabled]);
}
