export const SITE = {
  name: 'STBX',
  tagline: 'Native IPTV Media Player',
  version: '1.0.0',
  releaseLabel: '1.0.0',
  appStoreUrl: 'https://apps.apple.com/app/stbx-iptv-portal-player/id6844223466',
  githubRepoUrl: 'https://github.com/VishalT25/STBX',
  githubReleasesUrl: 'https://github.com/VishalT25/STBX/releases/latest',
  supportUrl: 'https://buymeacoffee.com/vishalt25',
} as const;

export interface PlatformDownload {
  id: 'macos' | 'windows' | 'linux';
  name: string;
  subtitle: string;
  formats: string;
  requirements: string;
  notes: string;
  ctaLabel: string;
}

export const PLATFORM_DOWNLOADS: PlatformDownload[] = [
  {
    id: 'macos',
    name: 'macOS',
    subtitle: 'Apple Silicon & Intel',
    formats: '.dmg (Universal)',
    requirements: 'macOS 13 Ventura or later',
    notes: 'Native WebKit playback with hardware-accelerated HEVC/H.264 and AirPlay.',
    ctaLabel: 'Download for macOS',
  },
  {
    id: 'windows',
    name: 'Windows',
    subtitle: 'Windows 10 & 11 (x64)',
    formats: '.msi / .exe',
    requirements: 'Windows 10 (1809+) or 11',
    notes: 'Lightweight WebView2 desktop app with Hls.js streaming and hardware decoding.',
    ctaLabel: 'Download for Windows',
  },
  {
    id: 'linux',
    name: 'Linux',
    subtitle: 'Ubuntu, Fedora & Arch',
    formats: '.AppImage / .deb',
    requirements: 'x86_64 · WebKitGTK 4.1+',
    notes: 'Portable AppImage or Debian package with zero Electron overhead.',
    ctaLabel: 'Download for Linux',
  },
];

export interface KeyboardShortcut {
  keys: string[];
  action: string;
  context: string;
}

export const KEYBOARD_SHORTCUTS: KeyboardShortcut[] = [
  { keys: ['Space'], action: 'Play / Pause', context: 'Player' },
  { keys: ['↑', '↓'], action: 'Previous / Next channel', context: 'Live TV' },
  { keys: ['←', '→'], action: 'Skip -10s / +10s', context: 'VOD & Series' },
  { keys: ['Tab'], action: 'Recall previous channel', context: 'Live TV' },
  { keys: ['F'], action: 'Toggle fullscreen', context: 'Player' },
  { keys: ['M'], action: 'Mute / Unmute audio', context: 'Player' },
  { keys: ['C'], action: 'Toggle subtitles menu', context: 'Player' },
  { keys: ['Q'], action: 'Channel Surf overlay', context: 'Live TV' },
  { keys: ['E'], action: 'EPG Program Guide', context: 'Live TV' },
  { keys: ['S'], action: 'Sleep timer', context: 'Player' },
  { keys: ['/'], action: 'Focus search bar', context: 'Global' },
  { keys: ['?'], action: 'Keyboard shortcuts reference', context: 'Global' },
  { keys: ['Esc'], action: 'Close modal or exit fullscreen', context: 'Global' },
];

export interface FaqItem {
  question: string;
  answer: string;
}

export const FAQ_ITEMS: FaqItem[] = [
  {
    question: 'Does STBX include any channels, movies, or subscriptions?',
    answer:
      'No. STBX is strictly an empty media player client. It does not include, host, broadcast, index, or sell any television channels, movies, playlists, or subscriptions. You must connect your own authorized Stalker or Ministra portal.',
  },
  {
    question: 'Why does STBX generate a virtual MAG MAC address?',
    answer:
      'Stalker and Ministra middleware portals authenticate set-top boxes using an Infomir hardware MAC address (typically starting with 00:1A:79) and MAG250/MAG254 headers. STBX generates a virtual hardware identity so you can connect your authorized portal without dedicated hardware.',
  },
  {
    question: 'My portal returns a 403 error or handshake timeout.',
    answer:
      'Double-check that your Portal URL matches the exact endpoint provided by your operator (usually ending in /c/ or /stalker_portal/server/load.php) and confirm your registered MAC address is active on your account. Run the Diagnostic Test in Settings → Portal to inspect the response.',
  },
  {
    question: 'macOS says STBX is damaged or from an unidentified developer.',
    answer:
      'If a build is not yet Apple-notarized, right-click STBX.app in Applications and choose Open, or allow it in System Settings → Privacy & Security.',
  },
  {
    question: 'Video plays without audio or fails on Linux.',
    answer:
      'Linux builds use WebKitGTK and GStreamer. Install the standard GStreamer plugin packages (gst-plugins-good, gst-plugins-bad, gst-libav) for full H.264, HEVC, and AAC support.',
  },
];
