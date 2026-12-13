export interface GuideSection {
  heading: string;
  paragraphs: string[];
  code?: string;
}

export interface GuideDoc {
  slug: string;
  title: string;
  shortTitle: string;
  description: string;
  updatedAt: string;
  readTime: string;
  sections: GuideSection[];
  relatedSlugs: string[];
}

export const GUIDES: GuideDoc[] = [
  {
    slug: 'stalker-portal-player-iphone-ipad',
    title: 'Stalker & Ministra Portal Player for iPhone and iPad',
    shortTitle: 'iPhone & iPad',
    description:
      'STBX for iOS and iPadOS plays your own Stalker or Ministra portal with a TV guide, Chromecast, AirPlay and Picture in Picture. Coming soon to the App Store.',
    updatedAt: '2026-12-12',
    readTime: '2 min read',
    relatedSlugs: [
      'how-to-setup-stalker-ministra-portal',
      'airplay-iptv-to-apple-tv',
      'fix-stalker-portal-403-handshake-error',
    ],
    sections: [
      {
        heading: 'A Native iOS Portal Player',
        paragraphs: [
          'STBX for iPhone and iPad is written in SwiftUI for iOS 18 and later. It has a timeline TV guide, movies and series, search, bookmarks, resume, online subtitles, Chromecast, AirPlay and Picture in Picture. It is coming soon to the App Store.',
        ],
      },
      {
        heading: 'Setting Up Your Portal',
        paragraphs: [
          'Enter the portal address your provider gave you, then the MAC address registered with them, and test the connection. You can also try the built-in demo, which plays sample streams, without any provider.',
        ],
      },
      {
        heading: 'What STBX Does Not Include',
        paragraphs: [
          'STBX is only a media player. It does not provide, host or sell any channels, films, series or subscriptions, and you are responsible for having the right to watch what your provider serves.',
        ],
      },
    ],
  },
  {
    slug: 'stalker-portal-player-macos',
    title: 'Free Stalker & Ministra IPTV Player for macOS',
    shortTitle: 'Stalker Player for macOS',
    description:
      'Run Stalker and Ministra IPTV portals natively on Apple Silicon and Intel Macs with hardware 4K decoding and AirPlay—free, no Electron bloat.',
    updatedAt: '2026-12-02',
    readTime: '3 min read',
    relatedSlugs: [
      'how-to-setup-stalker-ministra-portal',
      'airplay-iptv-to-apple-tv',
      'stbx-vs-vlc-kodi-iptv',
    ],
    sections: [
      {
        heading: 'Why macOS Needs a Native Stalker Client',
        paragraphs: [
          'Most desktop IPTV players on macOS are either dated web wrappers or heavy Electron apps that drain battery and stutter on 4K HEVC streams. STBX is built on Tauri v2 and Apple WebKit, delivering hardware-accelerated video playback with a clean macOS interface.',
          'You get instant channel switching, Picture-in-Picture, EPG program guides, and native AirPlay to Apple TV—all in a free Universal .dmg for Apple Silicon (M1/M2/M3/M4) and Intel Macs.',
        ],
      },
      {
        heading: 'Installing STBX on macOS',
        paragraphs: [
          'Download the latest Universal .dmg from GitHub Releases, drag STBX.app into Applications, and launch it. On first launch, if macOS Gatekeeper asks to confirm an unnotarized download, right-click STBX.app and click Open.',
        ],
      },
      {
        heading: 'Connecting Your Portal',
        paragraphs: [
          'STBX ships as an empty media player with no preloaded channels or subscriptions. Open Settings → Portal, enter your authorized Stalker or Ministra portal URL and your registered 00:1A:79 MAC address, and click Test Connection.',
        ],
      },
    ],
  },
  {
    slug: 'iptv-player-windows-linux',
    title: 'Free Native IPTV Player for Windows & Linux',
    shortTitle: 'Windows & Linux Guide',
    description:
      'Install STBX on Windows 10/11 (.msi/.exe) or Linux (.AppImage/.deb) for lightweight Stalker and Ministra playback without Electron overhead.',
    updatedAt: '2026-12-02',
    readTime: '3 min read',
    relatedSlugs: [
      'how-to-setup-stalker-ministra-portal',
      'fix-stalker-portal-403-handshake-error',
      'open-source-free-iptv-player',
    ],
    sections: [
      {
        heading: 'Windows 10 & 11 (.msi / .exe)',
        paragraphs: [
          'STBX uses Microsoft Edge WebView2 (pre-installed on Windows 11 and modern Windows 10) paired with Hls.js for adaptive HLS streaming. The bundled local proxy runs silently in the background with no terminal windows or extra runtimes required.',
        ],
      },
      {
        heading: 'Linux (.AppImage & .deb)',
        paragraphs: [
          'On Ubuntu, Debian, Fedora, and Arch, you can run the portable AppImage or install the .deb package. Make sure your system has GStreamer plugins installed for full H.264, HEVC, and AAC hardware/software decoding.',
        ],
        code: 'chmod +x STBX_*.AppImage && ./STBX_*.AppImage',
      },
    ],
  },
  {
    slug: 'how-to-setup-stalker-ministra-portal',
    title: 'How to Connect a Stalker / Ministra Portal with a Virtual MAG MAC',
    shortTitle: 'Stalker & MAG Setup',
    description:
      'Step-by-step guide to configuring a Stalker or Ministra middleware URL, virtual Infomir MAG250/254 MAC address, and serial number in STBX.',
    updatedAt: '2026-12-02',
    readTime: '4 min read',
    relatedSlugs: [
      'fix-stalker-portal-403-handshake-error',
      'stalker-portal-player-macos',
      'iptv-player-windows-linux',
    ],
    sections: [
      {
        heading: 'What You Need Before Starting',
        paragraphs: [
          'STBX is strictly a client player and does not provide streams. To connect, you need an authorized Stalker or Ministra portal URL and a MAC address registered with your operator.',
        ],
      },
      {
        heading: 'Portal URL & Virtual MAC Configuration',
        paragraphs: [
          'Open the Setup Wizard (or Settings → Portal) and enter the exact portal URL—typically ending in /c/ or /stalker_portal/server/load.php. Use the generated 00:1A:79 MAC address or enter the MAC registered to your account.',
          'If your provider enforces strict hardware verification, expand the Advanced Hardware section to specify STB Model (MAG250 or MAG254), Serial Number, and Device IDs.',
        ],
      },
    ],
  },
  {
    slug: 'fix-stalker-portal-403-handshake-error',
    title: 'How to Fix Stalker Portal 403 & Handshake Timeout Errors',
    shortTitle: 'Fix 403 & Handshake Errors',
    description:
      'Troubleshoot HTTP 403 Forbidden, MAC mismatch, and handshake timeout errors when connecting your Stalker or Ministra portal in STBX.',
    updatedAt: '2026-12-02',
    readTime: '3 min read',
    relatedSlugs: [
      'how-to-setup-stalker-ministra-portal',
      'stbx-vs-vlc-kodi-iptv',
      'iptv-player-windows-linux',
    ],
    sections: [
      {
        heading: '1. Verify the Exact Portal Path',
        paragraphs: [
          'Many 403 or 404 responses happen because the portal URL is missing /c/ or /stalker_portal/server/load.php. Test both formats using the built-in Test Connection diagnostic in Settings → Portal.',
        ],
      },
      {
        heading: '2. Check MAC Address & Hardware Info',
        paragraphs: [
          'Confirm that the 00:1A:79 MAC address in STBX matches the exact MAC registered on your authorized portal account. If your operator checks device signatures, enable Send Hardware Info under Advanced Hardware.',
        ],
      },
      {
        heading: '3. IP Lock & VPN Conflicts',
        paragraphs: [
          'Some portals bind active session tokens to your IP address. Avoid toggling a VPN mid-stream, and clear the portal cache in Settings if a stale token is stuck.',
        ],
      },
    ],
  },
  {
    slug: 'stbx-vs-vlc-kodi-iptv',
    title: 'STBX vs VLC & Kodi for Stalker / Ministra Portals',
    shortTitle: 'STBX vs VLC & Kodi',
    description:
      'Compare STBX with VLC and Kodi for Stalker/Ministra middleware: instant MAC handshakes, live search across thousands of channels, EPG, and subtitles.',
    updatedAt: '2026-12-02',
    readTime: '3 min read',
    relatedSlugs: [
      'stalker-portal-player-macos',
      'open-source-free-iptv-player',
      'how-to-setup-stalker-ministra-portal',
    ],
    sections: [
      {
        heading: 'Why VLC & Kodi Fall Short on Stalker Portals',
        paragraphs: [
          'VLC only plays raw M3U playlists or direct stream URLs—it cannot perform Stalker MAC handshakes, token refreshes, or EPG lookups. Kodi supports Stalker via third-party add-ons, but its 10-foot UI feels clunky with a mouse, trackpad, and keyboard on a laptop or desktop.',
        ],
      },
      {
        heading: 'Purpose-Built Desktop Experience',
        paragraphs: [
          'STBX is built specifically for desktop computers: press / anywhere to search live channels, VOD films, and multi-season series as you type, switch aspect ratios, load .srt/.vtt subtitles with timing sync, and watch in Picture-in-Picture.',
        ],
      },
    ],
  },
  {
    slug: 'airplay-iptv-to-apple-tv',
    title: 'How to AirPlay & Cast IPTV Streams to Apple TV & Smart TVs',
    shortTitle: 'AirPlay & Casting Guide',
    description:
      'Cast live TV, movies, and series from STBX to Apple TV via AirPlay on macOS or compatible network devices on Windows and Linux.',
    updatedAt: '2026-12-02',
    readTime: '2 min read',
    relatedSlugs: [
      'stalker-portal-player-macos',
      'how-to-setup-stalker-ministra-portal',
      'iptv-player-windows-linux',
    ],
    sections: [
      {
        heading: 'AirPlay on macOS',
        paragraphs: [
          'On macOS, STBX taps into native WebKit AirPlay support. Ensure your Mac and Apple TV (or AirPlay 2 TV) are on the same Wi-Fi network, then click the AirPlay icon in the STBX player bar to hand off the stream.',
        ],
      },
      {
        heading: 'Casting on Windows & Linux',
        paragraphs: [
          'On Windows and Linux, STBX uses the W3C Remote Playback API when supported by your browser/WebView environment, or you can cast via system display mirroring.',
        ],
      },
    ],
  },
  {
    slug: 'open-source-free-iptv-player',
    title: 'Open-Source, Free IPTV Player Without Ads or Subscriptions',
    shortTitle: 'Free & Open-Source',
    description:
      'STBX is 100% free to download and open-source on GitHub—no paywalls, no tracking, and no bundled streams. Learn how it stays free.',
    updatedAt: '2026-12-02',
    readTime: '2 min read',
    relatedSlugs: [
      'stbx-vs-vlc-kodi-iptv',
      'stalker-portal-player-macos',
      'iptv-player-windows-linux',
    ],
    sections: [
      {
        heading: 'Zero Paywalls, Zero Ads',
        paragraphs: [
          'Many IPTV apps lock basic features like EPG, search, or multiple profiles behind recurring subscriptions or inject ads into the player. STBX is completely free to download on macOS, Windows, and Linux with all features unlocked.',
        ],
      },
      {
        heading: 'Neutral Client Architecture',
        paragraphs: [
          'STBX is an independent open-source media player on GitHub. All portal credentials, favorites, and watch history stay locally on your device. If you enjoy using STBX, voluntary Buy Me a Coffee donations help support ongoing maintenance.',
        ],
      },
    ],
  },
];

export function getGuideBySlug(slug: string): GuideDoc | undefined {
  return GUIDES.find((g) => g.slug === slug);
}
