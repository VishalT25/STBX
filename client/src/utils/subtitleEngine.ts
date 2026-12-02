export interface SubtitleCue {
  id?: string;
  start: number; // in seconds
  end: number;   // in seconds
  text: string;
}

/**
 * Parse time string (00:01:23,456 or 00:01:23.456 or 01:23.456) to seconds.
 */
function parseTimestamp(timeStr: string): number | null {
  const clean = timeStr.trim().replace(',', '.');
  const parts = clean.split(':');
  if (parts.length === 3) {
    const hours = parseFloat(parts[0]);
    const minutes = parseFloat(parts[1]);
    const seconds = parseFloat(parts[2]);
    return hours * 3600 + minutes * 60 + seconds;
  } else if (parts.length === 2) {
    const minutes = parseFloat(parts[0]);
    const seconds = parseFloat(parts[1]);
    return minutes * 60 + seconds;
  }
  return null;
}

/**
 * Universal Subtitle Parser: Parses both SRT and WebVTT formats into verified SubtitleCue array.
 */
export function parseSubtitleCues(rawText: string): SubtitleCue[] {
  if (!rawText || !rawText.trim()) return [];

  const cues: SubtitleCue[] = [];
  const normalized = rawText.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  const blocks = normalized.split(/\n\s*\n/);

  for (const block of blocks) {
    const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length === 0) continue;

    // Check for WEBVTT header
    if (lines[0].startsWith('WEBVTT') || lines[0].startsWith('NOTE') || lines[0].startsWith('STYLE')) {
      continue;
    }

    // Look for arrow "-->" in lines
    let arrowLineIndex = -1;
    for (let i = 0; i < lines.length; i++) {
      if (lines[i].includes('-->')) {
        arrowLineIndex = i;
        break;
      }
    }

    if (arrowLineIndex === -1) continue;

    const timeLine = lines[arrowLineIndex];
    const [startStr, endStr] = timeLine.split('-->').map(s => s.trim());
    if (!startStr || !endStr) continue;

    // Remove any trailing WebVTT positioning attributes (e.g. "line:80% position:50%")
    const cleanEndStr = endStr.split(/\s+/)[0];

    const start = parseTimestamp(startStr);
    const end = parseTimestamp(cleanEndStr);

    if (start === null || end === null || isNaN(start) || isNaN(end) || end <= start) {
      continue;
    }

    const textLines = lines.slice(arrowLineIndex + 1);
    const text = textLines.join('\n').replace(/<[^>]*>/g, '').trim();

    if (text) {
      cues.push({
        start,
        end,
        text
      });
    }
  }

  // Sort chronologically
  cues.sort((a, b) => a.start - b.start);
  return cues;
}

/**
 * Convert any SRT text into valid WebVTT string.
 */
export function convertSrtToVtt(srtText: string): string {
  const cues = parseSubtitleCues(srtText);
  if (cues.length === 0) return 'WEBVTT\n\n';

  let vtt = 'WEBVTT\n\n';
  for (let i = 0; i < cues.length; i++) {
    const c = cues[i];
    const formatTime = (sec: number) => {
      const h = Math.floor(sec / 3600);
      const m = Math.floor((sec % 3600) / 60);
      const s = (sec % 60).toFixed(3);
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${s.padStart(6, '0')}`;
    };
    vtt += `${i + 1}\n${formatTime(c.start)} --> ${formatTime(c.end)}\n${c.text}\n\n`;
  }
  return vtt;
}

/**
 * Match active cue text for a given playback position and sync offset.
 */
export function getActiveCueText(
  cues: SubtitleCue[],
  currentTime: number,
  syncOffsetSec: number = 0
): string {
  if (!cues || cues.length === 0) return '';
  const adjustedTime = currentTime + syncOffsetSec;

  // Binary search or linear match (cues sorted)
  for (let i = 0; i < cues.length; i++) {
    const cue = cues[i];
    if (adjustedTime >= cue.start && adjustedTime <= cue.end) {
      return cue.text;
    }
    if (cue.start > adjustedTime) {
      break;
    }
  }

  return '';
}
