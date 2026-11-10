import { useState, useEffect, useCallback } from 'react';
import { db } from '../services/db';

export function useFavorites(profileId: string) {
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());

  const loadFavorites = useCallback(async () => {
    if (!profileId) return;
    try {
      const items = await db.favorites.where('profileId').equals(profileId).toArray();
      setFavoriteIds(new Set(items.map(i => i.channelId)));
    } catch {
      // Fallback to localStorage
      const local = localStorage.getItem(`aura_favs_${profileId}`);
      if (local) {
        try {
          setFavoriteIds(new Set(JSON.parse(local)));
        } catch {
          setFavoriteIds(new Set());
        }
      }
    }
  }, [profileId]);

  useEffect(() => {
    loadFavorites();
  }, [loadFavorites]);

  const toggleFavorite = useCallback(async (channelId: string) => {
    if (!profileId) return;

    setFavoriteIds(prev => {
      const next = new Set(prev);
      const isFav = next.has(channelId);
      if (isFav) {
        next.delete(channelId);
      } else {
        next.add(channelId);
      }

      // Update Dexie
      (async () => {
        try {
          if (isFav) {
            await db.favorites.where({ profileId, channelId }).delete();
          } else {
            await db.favorites.add({ profileId, channelId });
          }
        } catch {
          // Sync localStorage
          localStorage.setItem(`aura_favs_${profileId}`, JSON.stringify(Array.from(next)));
        }
      })();

      return next;
    });
  }, [profileId]);

  const isFavorite = useCallback((channelId: string) => {
    return favoriteIds.has(channelId);
  }, [favoriteIds]);

  return { favoriteIds, toggleFavorite, isFavorite, reloadFavorites: loadFavorites };
}
