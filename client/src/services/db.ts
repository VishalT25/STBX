import Dexie, { type Table } from 'dexie';
import { PortalProfile, StalkerChannel } from '../types';

export interface FavoriteItem {
  id?: number;
  channelId: string;
  profileId: string;
}

export interface HistoryItem {
  id?: number;
  channelId: string;
  profileId: string;
  watchedAt: number;
  channel: StalkerChannel;
}

export class StbxDatabase extends Dexie {
  profiles!: Table<PortalProfile, string>;
  favorites!: Table<FavoriteItem, number>;
  history!: Table<HistoryItem, number>;

  constructor() {
    super('StbxIPTV_DB');
    this.version(1).stores({
      profiles: 'id, name, isActive',
      favorites: '++id, [profileId+channelId], profileId, channelId',
      history: '++id, [profileId+channelId], profileId, watchedAt'
    });
  }
}

export const db = new StbxDatabase();

export const DEFAULT_DEMO_PROFILE: PortalProfile = {
  id: 'demo-profile',
  name: 'STBX Cloud Showcase',
  portalUrl: 'http://demo.stbx-iptv.internal:8080/c/',
  macAddress: '00:1A:79:B8:3F:12',
  isDemo: true,
  isActive: true,
  createdAt: Date.now()
};

export async function initDatabase(): Promise<PortalProfile> {
  const count = await db.profiles.count();
  if (count === 0) {
    await db.profiles.add(DEFAULT_DEMO_PROFILE);
    return DEFAULT_DEMO_PROFILE;
  }
  const active = await db.profiles.where('isActive').equals(1).first();
  if (active) return active;
  const first = await db.profiles.toCollection().first();
  return first || DEFAULT_DEMO_PROFILE;
}
