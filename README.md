# STBX ⚡
### High-Performance Apple-Native Stalker / Ministra IPTV Media Player

**STBX** is a **free-to-download**, production-grade, high-performance IPTV client application built for macOS and modern web environments. Designed with native Apple liquid-glass aesthetics, STBX interfaces with standard **Infomir MAG / Stalker / Ministra** middleware portals via virtual hardware MAC address authentication and custom header spoofing, delivering a zero-latency streaming experience with 4K UHD support, VOD feature films, TV series with seasons and episodes, native AirPlay/casting, and subtitles.

---

## ☕ Support STBX

STBX is completely **free to download and use**—no paywalls, no ads, and no subscriptions required from us. If STBX makes your viewing experience better and you'd like to help keep development and hosting running, consider buying me a coffee:

[![Buy Me A Coffee](https://img.shields.io/badge/Buy%20Me%20A%20Coffee-FFDD00?style=for-the-badge&logo=buy-me-a-coffee&logoColor=black)](https://buymeacoffee.com/vishalt25)

> You can customize the in-app donation link anytime via `VITE_SUPPORT_URL` or in [`client/src/config/brand.ts`](client/src/config/brand.ts).

---

## 🌟 Key Features

- **Ministra & Stalker Protocol Engine**: Emulates Infomir MAG250/254 set-top boxes with hardware MAC cookie injection, token negotiation, and stream command extraction.
- **Apple Liquid-Glass UI & Canvas**: Refined obsidian canvas (`#0d0c0e`), frosted translucent materials (`backdrop-blur-xl`), universal accent theme customizer, and fluid spring animations.
- **Comprehensive Media Support**:
  - **Live Broadcast TV**: Category filtering, instant channel switching, auto-reconnect, and interactive EPG.
  - **VOD Feature Films**: High-definition movie library with genre filtering and instant playback.
  - **TV Series Hub**: Multi-season, episode drawer with summaries, episode duration, and progress tracking.
  - **Subtitles & Closed Captions**: Embedded WebKit text tracks plus external `.vtt` and `.srt` file loading.
- **AirPlay & Local Network Casting**:
  - Stream directly to Apple TV, Smart TVs, and AirPlay/DLNA endpoints over local WiFi with minimal latency.
- **Floating Live Search**:
  - Instant autofill popover displaying live matching channels, movies, and series with direct keyboard navigation.
- **Subscription Tracker**:
  - In-app expiration tracker with visual alert banners and quick renewal date calculation.
- **High-Fidelity Video Controls**:
  - Slim, tactile media bar with scrub controls for VOD/series and "Jump to Live" sync for live TV.
  - Multi-aspect ratio toggle (`16:9`, `Fill`, `Cover`, `4:3`).
  - Picture-in-Picture (PiP) and Mini-player mode.
  - Stream diagnostics overlay (bitrate, buffer health, resolution, dropped frames).
- **Keyboard Shortcuts**:
  - <kbd>Space</kbd>: Play / Pause
  - <kbd>↑</kbd> / <kbd>↓</kbd>: Previous / Next channel
  - <kbd>←</kbd> / <kbd>→</kbd>: Skip -10s / +10s (VOD & Series)
  - <kbd>F</kbd>: Fullscreen toggle
  - <kbd>M</kbd>: Mute / Unmute
  - <kbd>Q</kbd>: Channel Surf overlay
  - <kbd>E</kbd>: EPG Program Guide
  - <kbd>S</kbd>: Stream Diagnostics Telemetry
  - <kbd>/</kbd>: Quick search

---

## 🏗 Architecture

```
┌────────────────────────────────────────────────────────┐
│                      STBX Client                       │
│    (React + TypeScript + Vite + Tailwind + Hls.js)     │
└───────────────────────────┬────────────────────────────┘
                            │ /api/*
┌───────────────────────────▼────────────────────────────┐
│                    STBX Proxy Server                   │
│                   (Node.js + Express)                  │
│  - Spoofed Headers: User-Agent, X-User-Agent, Cookie   │
│  - Protocol Handshake & Token Management               │
│  - Stream Proxy & LAN Casting Transceiver              │
└───────────────────────────┬────────────────────────────┘
                            │
┌───────────────────────────▼────────────────────────────┐
│      Target Stalker / Ministra Middleware Portal       │
│           (/stalker_portal/server/load.php)            │
└────────────────────────────────────────────────────────┘
```

---

## 🚀 Getting Started

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Start in Development Mode
```bash
npm run dev
```

- **Frontend Client**: [http://localhost:5173](http://localhost:5173)
- **Proxy Server**: [http://localhost:3001](http://localhost:3001)

### 3. Build for Production
```bash
npm run build
```

---

## ⚙️ Configuration & Setup

1. Launch STBX in your browser at `http://localhost:5173` or run the desktop app.
2. Open **Settings** (or click **Portal Setup** on first launch) to enter your provider's Stalker portal URL and your registered MAG MAC address.
3. Test your handshake with the built-in diagnostic tool.
4. Save and start streaming.

---

## ⚖️ Legal & Content Disclaimer

STBX is strictly an independent, general-purpose client media player utility (comparable to VLC or a standard web browser).
- **Zero Content Included**: STBX does **not** supply, host, store, index, scrape, broadcast, distribute, sell, or resell any media content, television channels, movies, playlists, or IPTV subscriptions. No channels or third-party credentials are bundled with STBX.
- **No Affiliation**: STBX and its developer(s) have **no affiliation, partnership, or association** with any third-party IPTV providers, content distributors, or Stalker/Ministra middleware operators.
- **User Responsibility**: Users are solely and exclusively responsible for supplying their own portal URLs/credentials and verifying that they hold lawful authorization to access any configured streams under applicable copyright and telecommunications laws. STBX strictly prohibits and does not condone unauthorized streaming of copyrighted material.
- **DMCA & Takedowns**: Because STBX hosts no servers or media streams and has no technical ability to disable third-party streams, any copyright notice must be directed to the respective third-party stream host or portal operator.
- **No Warranty & Limitation of Liability**: STBX is provided free of charge **"AS IS"** without warranties of any kind. The author(s) are not liable for any damages or claims arising from user-configured portals or third-party streams.
