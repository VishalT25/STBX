import React from 'react';
import { StalkerChannel } from '../types';

export interface ParsedEventInfo {
  isEvent: boolean;
  sportEmoji?: string;
  sportLabel?: string;
  timeString?: string;
  teamA?: string;
  teamB?: string;
  cleanName: string;
  displayInfo: string;
  gradient: string;
  monogram: string;
}

// Curated luxury gradient schemes based on hash
const LUXURY_GRADIENTS = [
  'from-amber-600/30 via-orange-950/40 to-black',
  'from-blue-600/30 via-indigo-950/40 to-black',
  'from-emerald-600/30 via-teal-950/40 to-black',
  'from-rose-600/30 via-red-950/40 to-black',
  'from-purple-600/30 via-violet-950/40 to-black',
  'from-cyan-600/30 via-sky-950/40 to-black',
  'from-fuchsia-600/30 via-pink-950/40 to-black',
];

const JUNK_INFO_PATTERNS = [
  /\[no channel info\]/i,
  /no channel info/i,
  /\[no info\]/i,
  /no info/i,
  /no epg/i,
  /no information/i,
  /^n\/a$/i,
  /^none$/i,
  /^undefined$/i,
  /^null$/i,
  /^channel \d+$/i,
];

/**
 * Filter out useless provider placeholder strings like "[No channel info]".
 */
export function isMeaningfulInfo(text?: string): boolean {
  if (!text) return false;
  const trimmed = text.trim();
  if (trimmed.length === 0) return false;
  for (const pattern of JUNK_INFO_PATTERNS) {
    if (pattern.test(trimmed)) return false;
  }
  return true;
}

/**
 * Intelligently parse raw channel names (including match fixtures, scheduled live feeds, regional tags).
 */
export function parseChannelBranding(channel: StalkerChannel): ParsedEventInfo {
  const rawName = (channel.name || '').trim();
  
  // 1. Check for scheduled time prefix e.g. "21:00 | Suns vs Hornets" or "00:00 | Pakistan vs Sri Lanka | est"
  let timeString: string | undefined;
  let remaining = rawName;

  const timeMatch = rawName.match(/^(\d{1,2}:\d{2})\s*\|\s*(.*)$/);
  if (timeMatch) {
    timeString = timeMatch[1];
    remaining = timeMatch[2].trim();
  }

  // Remove trailing time zone tags like "| est" or "| gmt"
  remaining = remaining.replace(/\s*\|\s*(est|pst|cst|gmt|utc|cet|bst)\b/gi, '').trim();

  // Remove quality tags for clean display
  const cleanName = remaining
    .replace(/\b(4K|UHD|FHD|HD|1080p|720p|HEVC|H\.265)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  // 2. Check for "Team A vs Team B" match pattern
  const vsMatch = cleanName.match(/^(.*?)\s+(?:vs\.?|v|-)\s+(.*)$/i);
  let teamA: string | undefined;
  let teamB: string | undefined;
  if (vsMatch) {
    teamA = vsMatch[1].trim();
    teamB = vsMatch[2].trim();
  }

  // 3. Sport & Event detection
  const lower = rawName.toLowerCase();
  let sportEmoji = '📡';
  let sportLabel = 'Live Stream';

  if (
    lower.includes('suns') ||
    lower.includes('hornets') ||
    lower.includes('lakers') ||
    lower.includes('warriors') ||
    lower.includes('celtics') ||
    lower.includes('nba') ||
    lower.includes('basketball') ||
    lower.includes('raptors') ||
    lower.includes('knicks')
  ) {
    sportEmoji = '🏀';
    sportLabel = 'Basketball / NBA';
  } else if (
    lower.includes('pakistan') ||
    lower.includes('sri lanka') ||
    lower.includes('cricket') ||
    lower.includes('ipl') ||
    lower.includes('bcci') ||
    lower.includes('t20') ||
    lower.includes('odi')
  ) {
    sportEmoji = '🏏';
    sportLabel = 'Cricket';
  } else if (
    lower.includes('soccer') ||
    lower.includes('football') ||
    lower.includes('fc') ||
    lower.includes('arsenal') ||
    lower.includes('chelsea') ||
    lower.includes('liverpool') ||
    lower.includes('real madrid') ||
    lower.includes('barcelona') ||
    lower.includes('manchester') ||
    lower.includes('uefa') ||
    lower.includes('fifa')
  ) {
    sportEmoji = '⚽';
    sportLabel = 'Soccer';
  } else if (
    lower.includes('ufc') ||
    lower.includes('boxing') ||
    lower.includes('fight') ||
    lower.includes('wwe') ||
    lower.includes('mma')
  ) {
    sportEmoji = '🥊';
    sportLabel = 'Combat Sports';
  } else if (
    lower.includes('f1') ||
    lower.includes('nascar') ||
    lower.includes('grand prix') ||
    lower.includes('racing') ||
    lower.includes('motogp')
  ) {
    sportEmoji = '🏎️';
    sportLabel = 'Motorsport';
  } else if (
    lower.includes('nhl') ||
    lower.includes('hockey')
  ) {
    sportEmoji = '🏒';
    sportLabel = 'Hockey';
  } else if (
    lower.includes('tennis') ||
    lower.includes('atp') ||
    lower.includes('wta') ||
    lower.includes('wimbledon')
  ) {
    sportEmoji = '🎾';
    sportLabel = 'Tennis';
  } else if (
    lower.includes('news') ||
    lower.includes('cnn') ||
    lower.includes('bbc') ||
    lower.includes('msnbc') ||
    lower.includes('fox news')
  ) {
    sportEmoji = '📰';
    sportLabel = 'News';
  } else if (
    lower.includes('movie') ||
    lower.includes('cinema') ||
    lower.includes('hbo') ||
    lower.includes('cinemax') ||
    lower.includes('showtime')
  ) {
    sportEmoji = '🎬';
    sportLabel = 'Cinema';
  } else if (lower.includes('sport') || lower.includes('espn') || lower.includes('tvs')) {
    sportEmoji = '🏆';
    sportLabel = 'Sports';
  }

  // 4. Construct meaningful clean display information
  let displayInfo = '';
  if (isMeaningfulInfo(channel.cur_playing)) {
    displayInfo = channel.cur_playing!.trim();
  } else if (isMeaningfulInfo(channel.cur_playing_desc)) {
    displayInfo = channel.cur_playing_desc!.trim();
  } else if (teamA && teamB) {
    displayInfo = timeString
      ? `${sportEmoji} ${sportLabel} • Scheduled at ${timeString}`
      : `${sportEmoji} ${sportLabel} Match`;
  } else if (timeString) {
    displayInfo = `Scheduled Event • ${timeString}`;
  } else if (sportLabel !== 'Live Stream') {
    displayInfo = `${sportEmoji} Live ${sportLabel} Broadcast`;
  } else {
    displayInfo = `Channel ${channel.number} • Live Transmission`;
  }

  // 5. Monogram (2 letters)
  let monogram = 'TV';
  if (teamA && teamB) {
    const a = teamA.split(/\s+/).pop()?.substring(0, 1) || teamA.substring(0, 1);
    const b = teamB.split(/\s+/).pop()?.substring(0, 1) || teamB.substring(0, 1);
    monogram = `${a}${b}`.toUpperCase();
  } else {
    const words = cleanName.split(/\s+/).filter(Boolean);
    if (words.length >= 2) {
      monogram = `${words[0][0]}${words[1][0]}`.toUpperCase();
    } else if (words.length === 1 && words[0].length >= 2) {
      monogram = words[0].substring(0, 2).toUpperCase();
    }
  }

  // 6. Deterministic Gradient from name hash
  let hash = 0;
  for (let i = 0; i < rawName.length; i++) {
    hash = (hash << 5) - hash + rawName.charCodeAt(i);
    hash |= 0;
  }
  const gradient = LUXURY_GRADIENTS[Math.abs(hash) % LUXURY_GRADIENTS.length];

  return {
    isEvent: Boolean(teamA && teamB || timeString),
    sportEmoji,
    sportLabel,
    timeString,
    teamA,
    teamB,
    cleanName: cleanName || rawName,
    displayInfo,
    gradient,
    monogram
  };
}
