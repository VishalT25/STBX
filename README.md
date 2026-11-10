# Aura IPTV ⚡
### A Modern, Ultra-Sleek Stalker / Ministra MAG Portal Web & Desktop Player

**Aura IPTV** is a production-grade, high-performance IPTV client application built for modern web and desktop environments. It interfaces with standard **Infomir MAG / Stalker / Ministra** middleware portals via virtual hardware MAC address authentication and custom header spoofing, delivering a world-class streaming experience reminiscent of Apple TV+ and Plex.

---

## 🌟 Key Features

- **Ministra & Stalker Protocol Engine**: Emulates Infomir MAG250 set-top boxes with hardware MAC cookie injection, token negotiation, and stream command extraction.
- **Glassmorphic Obsidian Dark Mode**: Refined `#080C14` backdrop, frosted translucent panels (`backdrop-blur-xl`), electric indigo/cyan glow accents, and fluid animations.
- **High-Fidelity Video Canvas**:
  - `hls.js` video playback engine with adaptive bitrate (ABR) switching and automatic error recovery.
  - Multi-aspect ratio toggle (`16:9`, `Fill`, `Cover`, `4:3`).
  - Auto-hiding On-Screen Display (OSD) with smooth fade-out during playback.
  - Real-time Stream Diagnostics & Telemetry (Buffer health, latency, bandwidth bitrate, dropped frames, resolution).
  - Picture-in-Picture (PiP) and Mini-player mode.
- **Channel Surfing & Navigation**:
  - Slide-out Channel Surf Drawer (`Q` or `←`).
  - Interactive Electronic Program Guide (EPG) drawer with live timeline progress bars.
  - Full search filter by channel name, channel number, and program title (`/`).
  - Category / Genre chips and sidebar filters.
  - Bookmarked Favorites and Recent Watch History.
- **Multiple Portal Profiles & Hardware Spoofing**:
  - Support for multiple Stalker / Ministra portals.
  - Auto-formatting Infomir MAC address input (`00:1A:79:XX:XX:XX`).
  - "Generate Random Infomir MAC" utility.
  - Live Connection Diagnostic tool measuring round-trip latency, token handshake status, active subscription expiry, and genre counts.
  - Instant 1-click **Cloud Showcase Demo** with real legal HLS feeds for testing without credentials.
- **Local Persistence**: IndexedDB via Dexie.js for instant caching of profiles, channels, favorites, and watch history.
- **Keyboard Shortcuts**: Full remote-control feel:
  - <kbd>Space</kbd>: Play / Pause
  - <kbd>↑</kbd> / <kbd>↓</kbd>: Previous / Next channel
  - <kbd>F</kbd>: Fullscreen toggle
  - <kbd>M</kbd>: Mute / Unmute
  - <kbd>Q</kbd> / <kbd>←</kbd>: Channel Surf overlay
  - <kbd>E</kbd>: EPG Program Guide
  - <kbd>S</kbd>: Stream Diagnostics Telemetry
  - <kbd>/</kbd>: Focus search bar

---

## 🏗 Architecture & Stalker Emulation

```
┌────────────────────────────────────────────────────────┐
│                   Aura IPTV Client                     │
│  (React 19 + TypeScript + Vite + Tailwind + Hls.js)    │
└───────────────────────────┬────────────────────────────┘
                            │ /api/*
┌───────────────────────────▼────────────────────────────┐
│              Aura Stalker Proxy Server                 │
│                 (Node.js + Express)                    │
│  - Spoofed Headers: User-Agent, X-User-Agent, Cookie   │
│  - Protocol Handshake & Token Management               │
│  - CORS Resolution & Stream URL Translation            │
└───────────────────────────┬────────────────────────────┘
                            │
┌───────────────────────────▼────────────────────────────┐
│      Target Stalker / Ministra Middleware Portal       │
│           (/stalker_portal/server/load.php)            │
└────────────────────────────────────────────────────────┘
```

### Spoofed Hardware Identifiers
The local proxy injects the required Infomir MAG headers on all upstream requests:
- **`User-Agent`**: `Mozilla/5.0 (QtEmbedded; U; Linux; C) AppleWebKit/533.3 (KHTML, like Gecko) MAG200 stbapp ver: 2 rev: 250 Safari/533.3`
- **`X-User-Agent`**: `Model: MAG250; Link: WiFi`
- **`Cookie`**: `mac=${encodeURIComponent(macAddress)}; stb_lang=en; timezone=GMT; keep_alive=1`
- **`Authorization`**: `Bearer <SESSION_TOKEN>`

### API Protocol Flow
1. **Handshake**: `GET ${portalUrl}?type=stb&action=handshake&token=&JsHttpRequest=1-xml`
2. **Profile Auth**: `GET ${portalUrl}?type=stb&action=get_profile&hd=1&stb_type=MAG250&auth_second_step=1&JsHttpRequest=1-xml`
3. **Categories / Genres**: `GET ${portalUrl}?type=itv&action=get_genres&JsHttpRequest=1-xml`
4. **Channel Directory**: `GET ${portalUrl}?type=itv&action=get_ordered_list&genre=${genreId}&fav=0&sortby=number&JsHttpRequest=1-xml`
5. **Stream Link Resolution**: `GET ${portalUrl}?type=itv&action=create_link&cmd=${encodeURIComponent(channelCmd)}&JsHttpRequest=1-xml`
6. **EPG Schedule**: `GET ${portalUrl}?type=itv&action=get_epg_info&period=24&JsHttpRequest=1-xml`

---

## 🚀 Quick Start

### 1. Install Dependencies
```bash
npm run install:all
```

### 2. Start Both Backend & Frontend
```bash
npm run dev
```

- **Frontend Client**: [http://localhost:5173](http://localhost:5173)
- **Proxy Server**: [http://localhost:3001](http://localhost:3001)

### 3. Usage & Setup
1. Launch the app in your browser at `http://localhost:5173`.
2. By default, **Aura Cloud Showcase Demo** is loaded, allowing you to immediately explore and test live HLS streaming channels.
3. Click the **Portal Setup** button (or the profile badge in the sidebar) to add your Stalker portal URL and Virtual MAC address.
4. Click **Test Connection** to diagnose your connection latency, authentication token, and account status.
5. Click **Save & Connect** to load your channels!
