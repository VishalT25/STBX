# Product

<!-- impeccable:product-schema 1 -->

## Platform

adaptive

## Users

IPTV subscribers and home theatre enthusiasts on macOS (via Tauri v2) and iOS/Apple TV who use Stalker / Ministra portal middleware. They want to watch live sports (Sportsnet, TSN, NBA, PPV), live news (CP24), 4K UHD broadcasts, and on-demand movies with zero lag, instant switching, and a polished Apple-native feel.

## Product Purpose

Transform IPTV from a clunky, pirate-box aesthetic into a first-class Apple media experience: fluid, responsive, whisper-quiet, and visually on par with macOS Apple TV and Apple Music.

## Positioning

Unlike bloated Electron wrappers or dated IPTV clients loaded with fake cyber/hacker monospaced aesthetics and laggy webviews, STBX delivers a lightweight native WebKit experience built with Apple human interface guidelines—fluid spring physics, translucent materials, instant keyboard navigation, and zero-configuration hardware onboarding.

## Operating Context

- Used in home offices and living rooms on MacBooks, desktop monitors, and connected displays.
- Fast switching during live games, scanning game scores and active transmissions.
- Evening cinema viewing with immersive backlighting and uninterrupted playback.
- Network environments with CORS restrictions and tokenized streaming media servers.

## Capabilities and Constraints

- **Capabilities**:
  - Full Stalker / Ministra middleware protocol support (handshake, token management, genre index, EPG, stream link resolution).
  - Native WebKit video rendering with HLS (`.m3u8`), HEVC/H.264 hardware acceleration, and picture-in-picture.
  - AirDrop-style hardware onboarding: automatic Infomir MAC provisioning, 1-tap copy, real-time portal diagnostics.
  - Dual viewing modes: macOS Native Media Browser (refined sidebar, segmented controls, channel grid) and Apple TV Cinema Stage.
  - Universal instant search across 12,000+ live feeds and VOD catalog with auto-scrolling category navigation.
- **Constraints**:
  - Requires backend or native proxy for Stalker authentication headers (`User-Agent: MAG250`, `Cookie: mac=...`).
  - VOD movie streams on specific Flussonic servers may require direct provider token validation.

## Brand Commitments

- **Aesthetic**: macOS Sonoma/Sequoia native media app (Apple TV / Music archetype).
- **Materials**: Apple liquid glass and vibrant materials (`ultraThinMaterial`, subtle 0.5px hairline dividers).
- **Typography**: San Francisco (`-apple-system`, `SF Pro Display`, `SF Pro Text`), balanced weights, no fake monospace for standard UI copy.
- **Color Palette**: Deep obsidian/charcoal canvas (`#0d0c0e`), rich Bordeaux wine accent (`#e11d48` / `#be123c`), warm ivory typography (`#f5f5f7`), and muted silver secondary labels (`#86868b`).
- **Motion**: iOS spring curves (`stiffness: 380, damping: 30`), fluid sliding segmented controls, tactile button feedback.

## Evidence on Hand

- Stalker Portal handshake and authorization protocol.
- Working live broadcast streams.
- Working Tauri v2 macOS build with native WebKit overlay.

## Product Principles

1. **Native Apple Affinity**: Every interaction, button, scrollbar, and segmented control must feel like it was crafted by Apple in Cupertino for macOS and iOS.
2. **Restraint Over Clutter**: Banish fake cyber/terminal monospaces, random glowing borders, and AI boilerplate. Generous negative space, purposeful hierarchy, and clear typography.
3. **Springy, Zero-Latency Feel**: Fluid micro-interactions with physical spring feedback. Actions happen immediately with zero perceptible lag.
4. **Cinematic Immersion**: When content is playing, the UI gracefully recedes. Ambient light echoes the screen without distracting from the broadcast.

## Accessibility & Inclusion

- WCAG AA contrast compliance (minimum 4.5:1 for body and controls).
- Keyboard-first navigation (arrow keys for channel switching, `/` for instant search, `Space` for play/pause, `F` for fullscreen, `M` for mute).
- Support for macOS system reduced motion preferences.
