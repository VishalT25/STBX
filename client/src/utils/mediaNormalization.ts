import { StalkerChannel } from '../types';

export interface LanguageInfo {
  code: string;
  name: string;
  flag: string;
}

export const KNOWN_LANGUAGES: LanguageInfo[] = [
  { code: 'all', name: 'All Languages', flag: '🌐' },
  { code: 'ar', name: 'Arabic', flag: '🇸🇦' },
  { code: 'bn', name: 'Bengali', flag: '🇮🇳' },
  { code: 'zh', name: 'Chinese', flag: '🇨🇳' },
  { code: 'cs', name: 'Czech', flag: '🇨🇿' },
  { code: 'da', name: 'Danish', flag: '🇩🇰' },
  { code: 'nl', name: 'Dutch', flag: '🇳🇱' },
  { code: 'en', name: 'English', flag: '🇬🇧' },
  { code: 'fi', name: 'Finnish', flag: '🇫🇮' },
  { code: 'fr', name: 'French', flag: '🇫🇷' },
  { code: 'de', name: 'German', flag: '🇩🇪' },
  { code: 'el', name: 'Greek', flag: '🇬🇷' },
  { code: 'gu', name: 'Gujarati', flag: '🇮🇳' },
  { code: 'he', name: 'Hebrew', flag: '🇮🇱' },
  { code: 'hi', name: 'Hindi', flag: '🇮🇳' },
  { code: 'hu', name: 'Hungarian', flag: '🇭🇺' },
  { code: 'id', name: 'Indonesian', flag: '🇮🇩' },
  { code: 'it', name: 'Italian', flag: '🇮🇹' },
  { code: 'ja', name: 'Japanese', flag: '🇯🇵' },
  { code: 'kn', name: 'Kannada', flag: '🇮🇳' },
  { code: 'ko', name: 'Korean', flag: '🇰🇷' },
  { code: 'ml', name: 'Malayalam', flag: '🇮🇳' },
  { code: 'mr', name: 'Marathi', flag: '🇮🇳' },
  { code: 'no', name: 'Norwegian', flag: '🇳🇴' },
  { code: 'pl', name: 'Polish', flag: '🇵🇱' },
  { code: 'pt', name: 'Portuguese', flag: '🇵🇹' },
  { code: 'pa', name: 'Punjabi', flag: '🇮🇳' },
  { code: 'ro', name: 'Romanian', flag: '🇷🇴' },
  { code: 'ru', name: 'Russian', flag: '🇷🇺' },
  { code: 'es', name: 'Spanish', flag: '🇪🇸' },
  { code: 'sv', name: 'Swedish', flag: '🇸🇪' },
  { code: 'tl', name: 'Tagalog / Filipino', flag: '🇵🇭' },
  { code: 'ta', name: 'Tamil', flag: '🇮🇳' },
  { code: 'te', name: 'Telugu', flag: '🇮🇳' },
  { code: 'th', name: 'Thai', flag: '🇹🇭' },
  { code: 'tr', name: 'Turkish', flag: '🇹🇷' },
  { code: 'uk', name: 'Ukrainian', flag: '🇺🇦' },
  { code: 'ur', name: 'Urdu', flag: '🇵🇰' },
  { code: 'vi', name: 'Vietnamese', flag: '🇻🇳' },
];

export interface MediaEdition {
  channel: StalkerChannel;
  language: string;
  languageCode: string;
  flag: string;
  quality?: string;
  rawTitle: string;
}

/**
 * Accurately identify if a channel item is on-demand media (movie or series)
 * vs a live broadcast TV channel.
 */
export function isVodChannel(channel: StalkerChannel): boolean {
  if (!channel) return false;
  if (channel.is_series) return true;

  // Live broadcast scheduled events like "21:00 | Suns vs Hornets" are never movies
  if (channel.name?.match(/^\d{1,2}:\d{2}\s*\|/)) {
    return false;
  }

  const genre = (channel.tv_genre_id || '').toLowerCase();
  if (genre.startsWith('vod') || genre === 'movies' || genre === 'series' || genre === 'cinema') {
    return true;
  }

  const cmd = (channel.cmd || '').toLowerCase();
  if (cmd.includes('/media/') || cmd.includes('.mpg') || cmd.includes('.mp4') || cmd.includes('.mkv')) {
    return true;
  }

  if (channel.year && String(channel.year).trim() !== '') {
    return true;
  }

  return false;
}

export interface UnifiedMediaItem {
  canonicalId: string;
  canonicalTitle: string;
  year?: string;
  logo?: string;
  description?: string;
  hd?: boolean;
  rating?: string;
  is_series?: boolean;
  genres?: string;
  editions: MediaEdition[];
  languages: LanguageInfo[];
  primaryEdition: StalkerChannel;
}

// Regex patterns for language extraction
const LANGUAGE_PATTERNS: Array<{ regex: RegExp; info: LanguageInfo }> = [
  // South Asian Languages
  { regex: /\b(tamil|tam|தமிழ்)\b/i, info: { code: 'ta', name: 'Tamil', flag: '🇮🇳' } },
  { regex: /\[(ta|tam)\]/i, info: { code: 'ta', name: 'Tamil', flag: '🇮🇳' } },
  { regex: /\b(telugu|tel|తెలుగు)\b/i, info: { code: 'te', name: 'Telugu', flag: '🇮🇳' } },
  { regex: /\[(te|tel)\]/i, info: { code: 'te', name: 'Telugu', flag: '🇮🇳' } },
  { regex: /\b(malayalam|mal|മലയാളം)\b/i, info: { code: 'ml', name: 'Malayalam', flag: '🇮🇳' } },
  { regex: /\[(ml|mal)\]/i, info: { code: 'ml', name: 'Malayalam', flag: '🇮🇳' } },
  { regex: /\b(kannada|kan|ಕನ್ನಡ)\b/i, info: { code: 'kn', name: 'Kannada', flag: '🇮🇳' } },
  { regex: /\[(kn|kan)\]/i, info: { code: 'kn', name: 'Kannada', flag: '🇮🇳' } },
  { regex: /\b(hindi|hin|bollywood|हिन्दी)\b/i, info: { code: 'hi', name: 'Hindi', flag: '🇮🇳' } },
  { regex: /\[(hi|hin)\]/i, info: { code: 'hi', name: 'Hindi', flag: '🇮🇳' } },
  { regex: /\b(punjabi|panjabi|pun|ਪੰਜਾਬੀ)\b/i, info: { code: 'pa', name: 'Punjabi', flag: '🇮🇳' } },
  { regex: /\[(pa|pun)\]/i, info: { code: 'pa', name: 'Punjabi', flag: '🇮🇳' } },
  { regex: /\b(bengali|bangla|ben|বাংলা)\b/i, info: { code: 'bn', name: 'Bengali', flag: '🇮🇳' } },
  { regex: /\[(bn|ben)\]/i, info: { code: 'bn', name: 'Bengali', flag: '🇮🇳' } },
  { regex: /\b(marathi|mar|मराठी)\b/i, info: { code: 'mr', name: 'Marathi', flag: '🇮🇳' } },
  { regex: /\[(mr|mar)\]/i, info: { code: 'mr', name: 'Marathi', flag: '🇮🇳' } },
  { regex: /\b(gujarati|guj|ગુજરાતી)\b/i, info: { code: 'gu', name: 'Gujarati', flag: '🇮🇳' } },
  { regex: /\[(gu|guj)\]/i, info: { code: 'gu', name: 'Gujarati', flag: '🇮🇳' } },
  { regex: /\b(urdu|urd|اردو)\b/i, info: { code: 'ur', name: 'Urdu', flag: '🇵🇰' } },
  { regex: /\[(ur|urd)\]/i, info: { code: 'ur', name: 'Urdu', flag: '🇵🇰' } },

  // European & Global Languages
  { regex: /\b(spanish|español|castellano|latino|esp)\b/i, info: { code: 'es', name: 'Spanish', flag: '🇪🇸' } },
  { regex: /\[(es|esp|lat|cast)\]/i, info: { code: 'es', name: 'Spanish', flag: '🇪🇸' } },
  { regex: /\b(english|eng|us|uk|vostfr|vf)\b/i, info: { code: 'en', name: 'English', flag: '🇬🇧' } },
  { regex: /\[(en|eng|us|uk)\]/i, info: { code: 'en', name: 'English', flag: '🇬🇧' } },
  { regex: /\b(french|français|fra)\b/i, info: { code: 'fr', name: 'French', flag: '🇫🇷' } },
  { regex: /\[(fr|fra)\]/i, info: { code: 'fr', name: 'French', flag: '🇫🇷' } },
  { regex: /\b(german|deutsch|ger)\b/i, info: { code: 'de', name: 'German', flag: '🇩🇪' } },
  { regex: /\[(de|ger)\]/i, info: { code: 'de', name: 'German', flag: '🇩🇪' } },
  { regex: /\b(italian|italiano|ita)\b/i, info: { code: 'it', name: 'Italian', flag: '🇮🇹' } },
  { regex: /\[(it|ita)\]/i, info: { code: 'it', name: 'Italian', flag: '🇮🇹' } },
  { regex: /\b(portuguese|português|pt|por|brazil)\b/i, info: { code: 'pt', name: 'Portuguese', flag: '🇵🇹' } },
  { regex: /\[(pt|br|por)\]/i, info: { code: 'pt', name: 'Portuguese', flag: '🇵🇹' } },
  { regex: /\b(arabic|arabe|ara|عربي)\b/i, info: { code: 'ar', name: 'Arabic', flag: '🇸🇦' } },
  { regex: /\[(ar|ara)\]/i, info: { code: 'ar', name: 'Arabic', flag: '🇸🇦' } },
  { regex: /\b(turkish|türkçe|tur)\b/i, info: { code: 'tr', name: 'Turkish', flag: '🇹🇷' } },
  { regex: /\[(tr|tur)\]/i, info: { code: 'tr', name: 'Turkish', flag: '🇹🇷' } },
  { regex: /\b(russian|русский|rus)\b/i, info: { code: 'ru', name: 'Russian', flag: '🇷🇺' } },
  { regex: /\[(ru|rus)\]/i, info: { code: 'ru', name: 'Russian', flag: '🇷🇺' } },
  { regex: /\b(polish|polski|pol|lektor)\b/i, info: { code: 'pl', name: 'Polish', flag: '🇵🇱' } },
  { regex: /\[(pl|pol)\]/i, info: { code: 'pl', name: 'Polish', flag: '🇵🇱' } },
  { regex: /\b(dutch|nederlands|nld)\b/i, info: { code: 'nl', name: 'Dutch', flag: '🇳🇱' } },
  { regex: /\[(nl|nld)\]/i, info: { code: 'nl', name: 'Dutch', flag: '🇳🇱' } },
  { regex: /\b(greek|hellenic|ελληνικά)\b/i, info: { code: 'el', name: 'Greek', flag: '🇬🇷' } },
  { regex: /\[(el|gr|gre)\]/i, info: { code: 'el', name: 'Greek', flag: '🇬🇷' } },
  { regex: /\b(hebrew|עברית)\b/i, info: { code: 'he', name: 'Hebrew', flag: '🇮🇱' } },
  { regex: /\[(he|heb)\]/i, info: { code: 'he', name: 'Hebrew', flag: '🇮🇱' } },
  { regex: /\b(swedish|svenska|swe)\b/i, info: { code: 'sv', name: 'Swedish', flag: '🇸🇪' } },
  { regex: /\[(sv|swe)\]/i, info: { code: 'sv', name: 'Swedish', flag: '🇸🇪' } },
  { regex: /\b(danish|dansk|dan)\b/i, info: { code: 'da', name: 'Danish', flag: '🇩🇰' } },
  { regex: /\[(da|dan)\]/i, info: { code: 'da', name: 'Danish', flag: '🇩🇰' } },
  { regex: /\b(norwegian|norsk|nor)\b/i, info: { code: 'no', name: 'Norwegian', flag: '🇳🇴' } },
  { regex: /\[(no|nor)\]/i, info: { code: 'no', name: 'Norwegian', flag: '🇳🇴' } },
  { regex: /\b(finnish|suomi|fin)\b/i, info: { code: 'fi', name: 'Finnish', flag: '🇫🇮' } },
  { regex: /\[(fi|fin)\]/i, info: { code: 'fi', name: 'Finnish', flag: '🇫🇮' } },
  { regex: /\b(romanian|română|ron)\b/i, info: { code: 'ro', name: 'Romanian', flag: '🇷🇴' } },
  { regex: /\[(ro|ron)\]/i, info: { code: 'ro', name: 'Romanian', flag: '🇷🇴' } },
  { regex: /\b(hungarian|magyar|hun)\b/i, info: { code: 'hu', name: 'Hungarian', flag: '🇭🇺' } },
  { regex: /\[(hu|hun)\]/i, info: { code: 'hu', name: 'Hungarian', flag: '🇭🇺' } },
  { regex: /\b(czech|čeština|cze)\b/i, info: { code: 'cs', name: 'Czech', flag: '🇨🇿' } },
  { regex: /\[(cs|cze)\]/i, info: { code: 'cs', name: 'Czech', flag: '🇨🇿' } },
  { regex: /\b(ukrainian|українська|ukr)\b/i, info: { code: 'uk', name: 'Ukrainian', flag: '🇺🇦' } },
  { regex: /\[(ua|ukr)\]/i, info: { code: 'uk', name: 'Ukrainian', flag: '🇺🇦' } },

  // East & Southeast Asian
  { regex: /\b(japanese|nihongo|jpn)\b/i, info: { code: 'ja', name: 'Japanese', flag: '🇯🇵' } },
  { regex: /\[(ja|jp|jpn)\]/i, info: { code: 'ja', name: 'Japanese', flag: '🇯🇵' } },
  { regex: /\b(korean|hangul|kor)\b/i, info: { code: 'ko', name: 'Korean', flag: '🇰🇷' } },
  { regex: /\[(ko|kr|kor)\]/i, info: { code: 'ko', name: 'Korean', flag: '🇰🇷' } },
  { regex: /\b(chinese|mandarin|cantonese|chn)\b/i, info: { code: 'zh', name: 'Chinese', flag: '🇨🇳' } },
  { regex: /\[(zh|cn|chn)\]/i, info: { code: 'zh', name: 'Chinese', flag: '🇨🇳' } },
  { regex: /\b(tagalog|filipino|pinoy)\b/i, info: { code: 'tl', name: 'Tagalog / Filipino', flag: '🇵🇭' } },
  { regex: /\[(tl|fil)\]/i, info: { code: 'tl', name: 'Tagalog / Filipino', flag: '🇵🇭' } },
  { regex: /\b(thai|ไทย)\b/i, info: { code: 'th', name: 'Thai', flag: '🇹🇭' } },
  { regex: /\[(th|tha)\]/i, info: { code: 'th', name: 'Thai', flag: '🇹🇭' } },
  { regex: /\b(vietnamese|tiếng việt|vie)\b/i, info: { code: 'vi', name: 'Vietnamese', flag: '🇻🇳' } },
  { regex: /\[(vi|vie)\]/i, info: { code: 'vi', name: 'Vietnamese', flag: '🇻🇳' } },
  { regex: /\b(indonesian|bahasa|ind)\b/i, info: { code: 'id', name: 'Indonesian', flag: '🇮🇩' } },
  { regex: /\[(id|ind)\]/i, info: { code: 'id', name: 'Indonesian', flag: '🇮🇩' } },
];

// Quality tag regex patterns
const QUALITY_REGEX = /\b(4k|uhd|fhd|hd|1080p|720p|hevc|h\.265|hdr10|hdr|bluray|web-dl)\b/gi;
const QUALITY_BRACKETS_REGEX = /\[(4k|uhd|fhd|hd|1080p|720p)\]/gi;

/**
 * Parse raw title and extract clean canonical name, language, and quality.
 */
export function parseMediaTitle(rawTitle: string): {
  canonicalTitle: string;
  language: LanguageInfo;
  quality?: string;
  extractedYear?: string;
} {
  if (!rawTitle) {
    return {
      canonicalTitle: '',
      language: { code: 'en', name: 'English', flag: '🇬🇧' },
    };
  }

  let clean = rawTitle.trim();

  // Extract year if present in parentheses e.g. "(2022)" or "(1999)" or trailing e.g. " 2017"
  let extractedYear: string | undefined;
  const yearMatch = clean.match(/\b(19\d\d|20\d\d)\b/);
  if (yearMatch) {
    extractedYear = yearMatch[1];
  }

  // Detect Language
  let detectedLanguage: LanguageInfo | null = null;
  for (const item of LANGUAGE_PATTERNS) {
    if (item.regex.test(clean)) {
      detectedLanguage = item.info;
      break;
    }
  }

  // Detect Quality
  let quality: string | undefined;
  if (/4k|uhd/i.test(clean)) quality = '4K';
  else if (/1080p|fhd/i.test(clean)) quality = '1080p';
  else if (/720p|hd/i.test(clean)) quality = 'HD';

  // Strip language indicators from canonical title
  // e.g. "Mersal (Tamil) HD 2017" -> "Mersal"
  // e.g. "El comensal (Spanish)" -> "El comensal"
  clean = clean
    .replace(/\((spanish|español|castellano|latino|english|french|français|german|deutsch|italian|italiano|portuguese|português|arabic|hindi|tamil|telugu|malayalam|kannada|punjabi|bengali|marathi|gujarati|urdu|turkish|russian|polish|dutch|greek|hebrew|swedish|danish|norwegian|finnish|romanian|hungarian|czech|ukrainian|tagalog|filipino|thai|vietnamese|indonesian|japanese|korean|chinese|multi-audio|dual|vf|vostfr|sub)\)/gi, '')
    .replace(/\[(es|esp|lat|cast|en|eng|us|uk|fr|fra|de|ger|it|ita|pt|br|ar|ara|hi|hin|ta|tam|te|tel|ml|mal|kn|kan|pa|pun|bn|ben|mr|mar|gu|guj|ur|urd|tr|tur|ru|rus|pl|pol|nl|ja|ko|zh|cn|el|gr|he|heb|sv|swe|da|dan|no|nor|fi|fin|ro|ron|hu|hun|cs|cze|uk|ukr|ua|tl|fil|th|tha|vi|vie|id|ind|multi)\]/gi, '')
    .replace(QUALITY_BRACKETS_REGEX, '')
    .replace(QUALITY_REGEX, '')
    .replace(/\b(19\d\d|20\d\d)\b/g, '') // remove year numbers from canonical title
    .replace(/\s+/g, ' ')
    .replace(/\s*-\s*$/, '')
    .replace(/\(\s*\)/g, '')
    .replace(/\[\s*\]/g, '')
    .trim();

  // If cleaning wiped out everything, revert to raw
  if (!clean) {
    clean = rawTitle.trim();
  }

  return {
    canonicalTitle: clean,
    language: detectedLanguage || { code: 'en', name: 'English', flag: '🇬🇧' },
    quality,
    extractedYear,
  };
}

/**
 * Group a list of channels/movies into unified items by canonical title and release year.
 * Deduplicates multiple language editions of the same film into a single unified card.
 */
export function groupMediaByCanonicalTitle(
  items: StalkerChannel[],
  preferredLanguageCode: string = 'all'
): UnifiedMediaItem[] {
  const map = new Map<string, UnifiedMediaItem>();

  for (const item of items) {
    // If it's a Live TV channel (not a movie or series), keep separate or normalize
    const isVod =
      Boolean(item.tv_genre_id?.startsWith('vod')) ||
      Boolean(item.cmd?.includes('/media/')) ||
      Boolean(item.year) ||
      Boolean(item.is_series);

    if (!isVod) {
      // Live TV channel: each channel stands on its own
      const key = `live-${item.id}`;
      map.set(key, {
        canonicalId: item.id,
        canonicalTitle: item.name,
        year: item.year,
        logo: item.logo,
        description: item.cur_playing_desc || item.cur_playing,
        hd: item.hd,
        is_series: false,
        editions: [
          {
            channel: item,
            language: 'Live',
            languageCode: 'live',
            flag: '📡',
            rawTitle: item.name,
          },
        ],
        languages: [{ code: 'live', name: 'Live Channel', flag: '📡' }],
        primaryEdition: item,
      });
      continue;
    }

    // VOD item: parse and group
    const { canonicalTitle, language, quality, extractedYear } = parseMediaTitle(item.name);
    const itemYear = item.year || extractedYear || '';
    const cleanLowerTitle = canonicalTitle.toLowerCase().trim();

    // Key by canonical title. Multiple language releases of the same film
    // (even if tagged with different premiere years like 2017 vs 2021) cluster into one entry.
    const groupKey = cleanLowerTitle;
    const existing = map.get(groupKey);

    const edition: MediaEdition = {
      channel: item,
      language: language.name,
      languageCode: language.code,
      flag: language.flag,
      quality: quality || (item.hd ? 'HD' : undefined),
      rawTitle: item.name,
    };

    if (!existing) {
      map.set(groupKey, {
        canonicalId: item.id,
        canonicalTitle,
        year: itemYear || undefined,
        logo: item.logo,
        description: item.cur_playing_desc || item.cur_playing,
        hd: item.hd || quality === '4K',
        rating: item.rating,
        is_series: Boolean(item.is_series),
        genres: item.genre_title,
        editions: [edition],
        languages: [language],
        primaryEdition: item,
      });
    } else {
      // Add edition if not duplicate channel
      if (!existing.editions.some(e => e.channel.id === item.id)) {
        existing.editions.push(edition);
      }
      if (!existing.languages.some(l => l.code === language.code)) {
        existing.languages.push(language);
      }
      // Upgrade logo if current has none
      if (!existing.logo && item.logo) {
        existing.logo = item.logo;
      }
      // Upgrade year if current has none
      if (!existing.year && itemYear) {
        existing.year = itemYear;
      }
      // Upgrade plot description if current has none
      if (!existing.description && (item.cur_playing_desc || item.cur_playing)) {
        existing.description = item.cur_playing_desc || item.cur_playing;
      }
      // If this edition matches the preferred language, set it as primary edition!
      if (preferredLanguageCode !== 'all' && language.code === preferredLanguageCode) {
        existing.primaryEdition = item;
      }
    }
  }

  return Array.from(map.values());
}
