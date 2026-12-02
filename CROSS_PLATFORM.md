# Cross-Platform Desktop Builds (macOS, Windows, Linux)

STBX uses **Tauri v2** (`client/src-tauri`) to ship native desktop installers for macOS, Windows, and Linux.

---

## 1. Platform Window & Titlebar Behavior

Window chrome is configured in `client/src-tauri/src/lib.rs` (with `app.windows: []` in `client/src-tauri/tauri.conf.json`):

- **macOS (`#[cfg(target_os = "macos")]`)**: Uses `TitleBarStyle::Overlay` with `hidden_title(true)` so the native traffic lights float cleanly over the sidebar/header, paired with `data-tauri-drag-region` on the header.
- **Windows & Linux (`#[cfg(not(target_os = "macos"))]`)**: Uses standard native window decorations (`decorations(true)`) so OS window controls (minimize/maximize/close) never overlap the app header.

---

## 2. Local Build Prerequisites

All platforms require **Node.js 20+** and **Rust 1.90+** (`edition = "2024"` in `client/src-tauri/Cargo.toml`).

### macOS
- Xcode Command Line Tools (`xcode-select --install`)
- Optional cross-arch Rust targets:
  ```bash
  rustup target add aarch64-apple-darwin x86_64-apple-darwin
  ```

### Windows
- **Microsoft Visual Studio C++ Build Tools** (Desktop development with C++ workload)
- **WebView2 Runtime** (pre-installed on Windows 10/11)

### Linux (Ubuntu / Debian)
```bash
sudo apt-get update
sudo apt-get install -y \
  build-essential \
  curl \
  wget \
  file \
  libxdo-dev \
  libssl-dev \
  libwebkit2gtk-4.1-dev \
  libappindicator3-dev \
  librsvg2-dev \
  patchelf
```

### Building Locally
```bash
npm run install:all
npm run tauri:build
```

---

## 3. Bundling `server/` for Standalone 1-Click Installers

Currently, `npm run tauri:dev` runs `server/` (the Express Stalker/Xtream proxy) alongside the Tauri client via `concurrently`. For standalone end-user downloads (`.dmg`, `.msi`, `.exe`, `.AppImage`, `.deb`), the backend proxy must be bundled inside the app so users do not need Node.js installed.

### Option A: Tauri Sidecar (`externalBin`) — Fastest Path
1. Compile `server/` into a standalone per-target binary using **Bun** (`bun build --compile`) or **Node SEA** / `@yao-pkg/pkg`:
   - `stbx-server-aarch64-apple-darwin`
   - `stbx-server-x86_64-apple-darwin`
   - `stbx-server-x86_64-pc-windows-msvc.exe`
   - `stbx-server-x86_64-unknown-linux-gnu`
2. Place binaries in `client/src-tauri/binaries/` and declare them in `client/src-tauri/tauri.conf.json`:
   ```json
   "bundle": {
     "externalBin": ["binaries/stbx-server"]
   }
   ```
3. Add `tauri-plugin-shell` and spawn the sidecar in `client/src-tauri/src/lib.rs` during `.setup()`, terminating the child process on app exit.

### Option B: Native Rust Proxy inside `src-tauri` — Best Long-Term Path
Port the Express proxy routes (`server/src/`) directly into `client/src-tauri/src/` using `axum` + `reqwest` (bound to `127.0.0.1` on an ephemeral or configured port) spawned on Tokio inside Tauri's `.setup()`. This eliminates Node/Bun binary overhead (~40–80 MB per platform) and simplifies code signing and notarization.

---

## 4. Video Codec & Playback Notes

| Platform | Webview Engine | HLS Playback Engine | Notes |
| --- | --- | --- | --- |
| **macOS** | WKWebView | Native AVPlayer (Live) / `Hls.js` (VOD) | Supports VideoToolbox hardware deinterlacing (1080i) and native AirPlay. |
| **Windows** | WebView2 (Edge/Chromium) | `Hls.js` (MSE) | Supports H.264/AAC hardware decode and W3C Remote Playback (`Cast to Device`). |
| **Linux** | WebKitGTK 4.1 | `Hls.js` (MSE) | Requires GStreamer codec plugins (`gstreamer1.0-plugins-good`, `gstreamer1.0-plugins-bad`, `gstreamer1.0-libav`) on the user's system for H.264/AAC decoding. |

---

## 5. Automated Multi-OS Releases (GitHub Actions)

`.github/workflows/release.yml` builds macOS (`.dmg` for Apple Silicon & Intel), Windows (`.msi` / `.exe`), and Linux (`.AppImage` / `.deb`) installers on any version tag push:

```bash
git tag v1.0.0
git push origin v1.0.0
```
