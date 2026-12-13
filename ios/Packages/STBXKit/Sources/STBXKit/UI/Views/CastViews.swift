import SwiftUI

/// Appears only when there is a Chromecast to send to.
struct CastMenu: View {
    let appState: STBXAppState

    private var playback: PlaybackCoordinator { appState.playback }

    var body: some View {
        if !playback.cast.devices.isEmpty, playback.cast.device == nil {
            Menu {
                Section(styled: "Cast to") {
                    ForEach(playback.cast.devices) { device in
                        Button(device.name, systemImage: "tv") { playback.startCasting(to: device) }
                    }
                }
            } label: {
                Image(systemName: "tv.badge.wifi")
                    .font(.headline)
                    .foregroundStyle(.white)
                    .frame(width: 44, height: 44)
                    .contentShape(Circle())
            }
            .stbxGlassSurface(in: Circle(), interactive: true)
            .accessibilityLabel("Cast to a TV")
        }
    }
}

/// The player while the picture is on a TV: a remote.
struct CastRemoteView: View {
    let appState: STBXAppState
    let device: CastDevice
    @State private var scrub: Double?

    private var playback: PlaybackCoordinator { appState.playback }

    var body: some View {
        let isLive = playback.currentMediaType == .live
        VStack(spacing: 24) {
            HStack {
                Button("Close", systemImage: "chevron.down") { playback.isFullScreenPresented = false }
                    .labelStyle(.iconOnly)
                    .stbxGlassButton()
                Spacer()
            }
            Spacer()
            Image(systemName: "tv.badge.wifi")
                .font(.largeTitle)
                .foregroundStyle(Theme.accent)
            VStack(spacing: 6) {
                Text(playback.currentChannel.map { ChannelBrandingParser.parse($0).cleanName } ?? "")
                    .stbxFont(.title2, weight: .bold)
                    .multilineTextAlignment(.center)
                Text(playback.cast.status.isBuffering ? "Starting on \(device.name)…" : "Playing on \(device.name)")
                    .stbxFont(.subheadline)
                    .foregroundStyle(.secondary)
            }
            if !isLive, playback.duration > 0 {
                Slider(
                    value: Binding(get: { scrub ?? playback.currentTime }, set: { scrub = $0 }),
                    in: 0...playback.duration
                ) { editing in
                    if !editing, let target = scrub {
                        playback.seek(to: target)
                        scrub = nil
                    }
                }
            }
            HStack(spacing: 36) {
                if !isLive {
                    Button("Back 10 seconds", systemImage: "gobackward.10") { playback.skip(by: -10) }
                }
                Button(playback.isPlaying ? "Pause" : "Play", systemImage: playback.isPlaying ? "pause.fill" : "play.fill") {
                    playback.togglePlayPause()
                }
                .font(.largeTitle)
                if !isLive {
                    Button("Forward 10 seconds", systemImage: "goforward.10") { playback.skip(by: 10) }
                }
            }
            .labelStyle(.iconOnly)
            .font(.title)
            .foregroundStyle(.primary)
            Spacer()
            Button("Watch on This Device") { Task { await playback.stopCasting() } }
                .stbxGlassButton()
                .controlSize(.large)
        }
        .padding(24)
        .frame(maxWidth: 480)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}
