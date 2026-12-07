---
name: STBX
description: Apple-grade home theatre and Stalker IPTV media client for macOS and iOS
colors:
  canvas: "#0d0c0e"
  surface: "#141316"
  surface-card: "#18171b"
  surface-card-hover: "#201f24"
  border-hairline: "rgba(255, 255, 255, 0.08)"
  border-subtle: "rgba(255, 255, 255, 0.14)"
  accent-primary: "#e11d48"
  accent-rose: "#fb7185"
  accent-bordeaux: "#be123c"
  text-primary: "#f5f5f7"
  text-secondary: "#86868b"
  text-muted: "rgba(255, 255, 255, 0.40)"
  status-active: "#10b981"
  status-warning: "#f59e0b"
typography:
  display:
    fontFamily: "'Bricolage Grotesque', var(--font-heading), -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "3rem"
    fontWeight: 700
    lineHeight: 1.1
    letterSpacing: "-0.025em"
  title:
    fontFamily: "'Bricolage Grotesque', var(--font-heading), -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "1.5rem"
    fontWeight: 600
    lineHeight: 1.25
    letterSpacing: "-0.02em"
  body:
    fontFamily: "'Hanken Grotesk', var(--font-body), -apple-system, BlinkMacSystemFont, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.5
    letterSpacing: "-0.01em"
  mono:
    fontFamily: "'Geist Mono', 'SF Mono', Menlo, monospace"
    fontSize: "0.8125rem"
    fontWeight: 500
rounded:
  sm: "8px"
  md: "12px"
  lg: "16px"
  xl: "24px"
  full: "9999px"
spacing:
  xs: "4px"
  sm: "8px"
  md: "16px"
  lg: "24px"
  xl: "32px"
components:
  button-primary:
    backgroundColor: "{colors.accent-primary}"
    textColor: "{colors.text-primary}"
    rounded: "{rounded.full}"
    padding: "10px 24px"
  card-media:
    backgroundColor: "{colors.surface-card}"
    rounded: "{rounded.xl}"
    border: "{colors.border-hairline}"
---

## Overview

STBX is an Apple-native Home Theatre and Stalker IPTV application modeled directly on macOS Sonoma/Sequoia media paradigms (Apple TV, QuickTime, Apple Music). It rejects generic AI terminal aesthetics, fake monospaced typography, and harsh borders in favor of Cupertino-style materials, translucent acrylic sidebars, fluid spring physics, and focused typography.

## Colors

- **Canvas & Backing**: Deep Obsidian Black (`#0d0c0e`) providing rich cinema contrast without washed-out grays.
- **Apple Translucent Materials**: Translucent panels (`rgba(20, 19, 22, 0.90)` to `rgba(24, 23, 27, 0.80)`) with `backdrop-blur-2xl` and 0.5px hairline separators (`rgba(255, 255, 255, 0.08)`).
- **Signature Accent**: Apple-style vibrant wine & rose lacquer (`#e11d48` primary, `#fb7185` secondary highlight, `#be123c` deep bordeaux).
- **Typography & Labels**: Warm Apple ivory (`#f5f5f7`) for primary titles, muted titanium (`#86868b`) for secondary metadata, and translucent silver (`rgba(255, 255, 255, 0.40)`) for tertiary notes.

## Typography

- **Pairings**: Bricolage Grotesque + Hanken Grotesk (default), Geist + Geist Mono, Inter, or San Francisco. Fonts are bundled; no network requests.
- **iOS engine**: semantic roles (`.stbxFont(.title)`), resolved through CoreText with variable `wght`/`opsz` axes and scaled by `UIFontMetrics`, so every role follows Dynamic Type. Headings use the pairing's display face; body, labels and controls its text face. Navigation titles follow the pairing.
- **Monospace Discipline**: Monospace (`SF Mono`, `Menlo`) is restricted strictly to technical hardware data (Infomir MAC addresses, IP addresses, latency readouts in `ms`). All UI copy, button labels, channel names, and descriptions use SF Pro.
- **Proportions**: Large titles use tight tracking (`-0.025em`) with balanced weights; labels use natural sentence casing without shouting uppercase kickers.

## Layout

- **macOS Source List Sidebar**: Translucent left navigation (`w-64`) with integrated traffic light clearance, sliding segmented control for `Live TV` vs `Movies`, quick library categories, and filtered folder directories.
- **Spotlight Toolbar**: Top navigation with macOS window drag region (`data-tauri-drag-region`), centered Spotlight-style search bar (`/`), active directory pill, and discrete system clock.
- **Billboard Hero Stage**: Dynamic cinema backdrop with ambient blurred vignette, live broadcast tags, and quick-play actions.
- **Swimlanes**: Smooth horizontal carousels with 2:3 vertical posters for movies and 16:9 cards for live sports.

## Elevation & Depth

- **Tonal Layering Over Drop Shadows**: Visual hierarchy is created through translucent material layering (`bg-white/[0.04]` to `bg-white/[0.14]`) rather than exaggerated flat offset shadows.
- **Ambilight Cinema Bloom**: Video player viewport projects a soft radial gaussian blur (`blur-3xl`) onto the surrounding canvas, echoing the dominant video tones.
- **Depth Hierarchy**:
  - Base: `#0d0c0e`
  - Floating Content: `backdrop-blur-2xl bg-white/[0.06] border border-white/[0.08]`
  - Floating HUD / Controls: `backdrop-blur-3xl bg-black/70 border border-white/[0.14] shadow-2xl`

## Shapes

- **Corner Radii**:
  - Dialogs & Setup Assistant: `rounded-[28px]`
  - Media Cards & Video HUD: `rounded-2xl` (`16px`)
  - Buttons & Badges: `rounded-full` pills
  - Input Fields: `rounded-xl` (`12px`)

## Components

- **Portal Setup (iOS)**: Full-screen, one question per screen (Welcome → Address → Device → Connect) over the muted demo feed. The device step centres on a glass **device label plate**: model, MAC (mono), and a Code 128 barcode generated from the real MAC, with Copy / Send / New. The connect step reports real handshake data (categories, plan, expiry, response time); failures show what was sent and how to fix it. No progress dots, no pulsing rings.
- **Floating AVPlayer HUD**: Translucent floating control capsule with central play disc, scrub timeline, volume slider, and aspect ratio switcher.
- **Segmented Control**: macOS-style pill switcher with smooth background sliding highlights.

## Do's and Don'ts

### Do's
- Use authentic Apple San Francisco typography for all text.
- Use hairline borders (`border-white/[0.08]`) and translucent background blurs.
- Use spring physics for modal transitions and button press states (`active:scale-[0.98]`).
- Display channel numbers as discrete clean numerals with `tabular-nums`.

### Don'ts
- Do not use monospace on standard labels, buttons, or category titles.
- Do not use kickers or eyebrows above titles (e.g. `LIVE //`, `MINISTRA GATEWAY`).
- Do not use gradient text or glowing multi-color borders.
- Do not use fake random progress bars as placeholder decoration.
