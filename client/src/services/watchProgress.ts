export interface WatchProgressItem {
  mediaId: string;
  title: string;
  cover?: string;
  currentTime: number;
  duration: number;
  percentage: number;
  lastWatchedAt: number;
  mediaType: 'movie' | 'series' | 'episode';
  seasonNumber?: number;
  episodeNumber?: number;
  episodeTitle?: string;
}

const STORAGE_KEY = 'stbx_watch_progress';

export class WatchProgressService {
  private static getStore(): Record<string, WatchProgressItem> {
    try {
      const data = localStorage.getItem(STORAGE_KEY);
      return data ? JSON.parse(data) : {};
    } catch {
      return {};
    }
  }

  private static saveStore(store: Record<string, WatchProgressItem>): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
    } catch (e) {
      console.warn('Failed to save watch progress:', e);
    }
  }

  /**
   * Save or update progress for a movie or episode.
   */
  static saveProgress(item: Omit<WatchProgressItem, 'percentage' | 'lastWatchedAt'>): void {
    if (!item.mediaId || !item.duration || item.duration <= 0) return;

    // Don't save if watched less than 15 seconds
    if (item.currentTime < 15) return;

    const percentage = Math.min(100, Math.round((item.currentTime / item.duration) * 100));

    // If watched over 95%, consider it completed and remove from continue watching
    if (percentage >= 95) {
      this.removeProgress(item.mediaId);
      return;
    }

    const store = this.getStore();
    store[item.mediaId] = {
      ...item,
      percentage,
      lastWatchedAt: Date.now()
    };

    // Cap store to 50 items to keep storage lightweight
    const entries = Object.entries(store);
    if (entries.length > 50) {
      entries.sort((a, b) => b[1].lastWatchedAt - a[1].lastWatchedAt);
      const trimmed = Object.fromEntries(entries.slice(0, 50));
      this.saveStore(trimmed);
      return;
    }

    this.saveStore(store);
  }

  /**
   * Get progress for a specific media item.
   */
  static getProgress(mediaId: string): WatchProgressItem | null {
    if (!mediaId) return null;
    const store = this.getStore();
    return store[mediaId] || null;
  }

  /**
   * Get all continue watching items sorted by most recently watched.
   */
  static getAllContinueWatching(): WatchProgressItem[] {
    const store = this.getStore();
    return Object.values(store).sort((a, b) => b.lastWatchedAt - a.lastWatchedAt);
  }

  /**
   * Remove progress for a media item.
   */
  static removeProgress(mediaId: string): void {
    if (!mediaId) return;
    const store = this.getStore();
    if (store[mediaId]) {
      delete store[mediaId];
      this.saveStore(store);
    }
  }
}
