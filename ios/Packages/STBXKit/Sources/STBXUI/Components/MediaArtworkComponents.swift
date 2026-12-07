import AVFoundation
import STBXCore
import STBXPlayer
import SwiftUI

public struct ChannelCardView: View {
    public let channel: StalkerChannel
    public let isActive: Bool
    public let isFavorite: Bool
    public let onTap: () -> Void
    public let onToggleFavorite: () -> Void
    public let onShowEPG: () -> Void
    private let preview: (@MainActor () async -> PreviewSource)?

    public init(
        channel: StalkerChannel,
        isActive: Bool,
        isFavorite: Bool,
        onTap: @escaping () -> Void,
        onToggleFavorite: @escaping () -> Void,
        onShowEPG: @escaping () -> Void,
        preview: (@MainActor () async -> PreviewSource)? = nil
    ) {
        self.preview = preview
        self.channel = channel
        self.isActive = isActive
        self.isFavorite = isFavorite
        self.onTap = onTap
        self.onToggleFavorite = onToggleFavorite
        self.onShowEPG = onShowEPG
    }

    public var body: some View {
        let info = ChannelBrandingParser.parse(channel)
        Button(action: onTap) {
            VStack(alignment: .leading, spacing: 8) {
                ZStack {
                    Theme.placeholder

                    // Monogram underneath until (unless) a logo loads over it.
                    if channel.logo == nil {
                        eventCenterpiece(info: info)
                    }
                    Artwork(url: channel.logo, contentMode: .fit)
                        .padding(14)

                    // Top overlay: Channel Number + Favorite
                    VStack {
                        HStack {
                            if let num = channel.number, !num.isEmpty {
                                Text("CH \(num)")
                                    .stbxFont(.caption2, weight: .semibold)
                                    .monospacedDigit()
                                    .padding(.horizontal, 8)
                                    .padding(.vertical, 4)
                                    .background(.ultraThinMaterial, in: Capsule())
                            }
                            if channel.hd {
                                Text("HD")
                                    .stbxFont(.caption2, weight: .bold)
                                    .padding(.horizontal, 6)
                                    .padding(.vertical, 3)
                                    .background(.ultraThinMaterial, in: Capsule())
                            }
                            Spacer()
                            Button(action: onToggleFavorite) {
                                Image(systemName: isFavorite ? "bookmark.fill" : "bookmark")
                                    .font(.subheadline)
                                    .foregroundStyle(isFavorite ? Theme.accent : .white)
                                    .frame(width: 44, height: 44)
                                    .contentShape(Rectangle())
                            }
                            .buttonStyle(.plain)
                        }
                        Spacer()
                        if let epg = channel.epg.first, epg.isLiveNow {
                            GeometryReader { geo in
                                ZStack(alignment: .leading) {
                                    Rectangle().fill(Color.white.opacity(0.2))
                                    Rectangle()
                                        .fill(Theme.accent)
                                        .frame(width: geo.size.width * epg.progress)
                                }
                            }
                            .frame(height: 3)
                        }
                    }
                    .padding(6)
                }
                .aspectRatio(16 / 9, contentMode: .fit)
                .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 16, style: .continuous)
                        .stroke(isActive ? Theme.accent : Color.white.opacity(0.10), lineWidth: isActive ? 2 : 0.5)
                )

                VStack(alignment: .leading, spacing: 2) {
                    Text(info.cleanName)
                        .stbxFont(.subheadline, weight: .semibold)
                        .lineLimit(1)
                        .foregroundStyle(isActive ? Theme.accent : .primary)
                    Text(info.displayInfo)
                        .stbxFont(.caption)
                        .lineLimit(1)
                        .foregroundStyle(.secondary)
                }
                .padding(.horizontal, 2)
            }
        }
        .buttonStyle(.plain)
        .contextMenu {
            Button("Watch Now", systemImage: "play.fill", action: onTap)
            Button("Program Guide", systemImage: "calendar", action: onShowEPG)
            Button(
                isFavorite ? "Remove Bookmark" : "Bookmark",
                systemImage: isFavorite ? "bookmark.slash" : "bookmark",
                action: onToggleFavorite
            )
        } preview: {
            ChannelPreview(title: info.cleanName, logo: channel.logo, resolve: preview)
        }
    }

    @ViewBuilder
    private func eventCenterpiece(info: ParsedEventInfo) -> some View {
        VStack(spacing: 6) {
            Image(systemName: info.sportSymbol)
                .font(.title2.weight(.semibold))
                .foregroundStyle(.white.opacity(0.9))

            if let a = info.teamA, let b = info.teamB {
                Text("\(a) vs \(b)")
                    .stbxFont(.caption, weight: .semibold)
                    .lineLimit(1)
                    .padding(.horizontal, 10)
                    .padding(.vertical, 4)
                    .background(.ultraThinMaterial, in: Capsule())
            } else {
                Text(info.monogram)
                    .stbxFont(.title3, weight: .bold)
                    .foregroundStyle(.white.opacity(0.85))
            }

            if let time = info.timeString {
                Text(time)
                    .stbxFont(.caption2, weight: .medium)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.75))
            }
        }
        .padding(.horizontal, 12)
    }
}

/// The touch-and-hold peek: one muted live stream, only while the preview is open.
struct ChannelPreview: View {
    private enum Phase: Equatable { case loading, playing, failed(String) }

    let title: String
    let logo: String?
    let resolve: (@MainActor () async -> PreviewSource)?

    @State private var player = AVPlayer()
    @State private var layer: AVPlayerLayer?
    @State private var phase = Phase.loading

    var body: some View {
        ZStack {
            Theme.placeholder
            // Logo and spinner stay until a frame is really on screen, never a black box.
            if phase != .playing {
                VStack(spacing: 10) {
                    Artwork(url: logo, contentMode: .fit)
                        .frame(width: 120, height: 60)
                    switch phase {
                    case .failed(let reason):
                        Text(reason)
                            .font(.caption)
                            .multilineTextAlignment(.center)
                            .foregroundStyle(.white)
                            .padding(.horizontal, 16)
                    default:
                        ProgressView().tint(.white)
                    }
                }
            }
            AVPlayerSurfaceView(player: player, aspectRatio: .fit, onLayerReady: { ready in Task { layer = ready } })
                .opacity(phase == .playing ? 1 : 0)
        }
        .frame(width: 340, height: 192)
        .accessibilityLabel("Preview of \(title)")
        .task {
            guard let source = await resolve?() else { return }
            let item: AVPlayerItem
            switch source {
            case .item(let found): item = found
            case .unavailable(let reason):
                phase = .failed(reason)
                return
            }
            player.isMuted = true
            player.replaceCurrentItem(with: item)
            player.play()
            // Live streams can take 15 seconds to produce a first frame (8 s segments).
            for _ in 0..<125 {
                if layer?.isReadyForDisplay == true {
                    phase = .playing
                    return
                }
                if item.status == .failed { break }
                try? await Task.sleep(for: .milliseconds(200))
                if Task.isCancelled { return }
            }
            phase = .failed(PortalStream.explain(item.error))
        }
        .onDisappear { player.replaceCurrentItem(with: nil) }
    }
}

public struct PosterCardView: View {
    public let item: UnifiedMediaItem
    public let progressPercent: Double?

    public init(item: UnifiedMediaItem, progressPercent: Double? = nil) {
        self.item = item
        self.progressPercent = progressPercent
    }

    public var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            ZStack(alignment: .topTrailing) {
                Theme.placeholder

                // Title placeholder underneath; the poster covers it once loaded.
                posterPlaceholder
                Artwork(url: item.logo)

                VStack {
                    HStack {
                        if item.editions.count > 1 {
                            Label("\(item.editions.count)", systemImage: "globe")
                                .labelStyle(.titleAndIcon)
                                .stbxFont(.caption2, weight: .semibold)
                                .lineLimit(1)
                                .accessibilityLabel("\(item.editions.count) languages")
                                .padding(.horizontal, 7)
                                .padding(.vertical, 3)
                                .background(.ultraThinMaterial, in: Capsule())
                        }
                        Spacer()
                        if item.hd {
                            Text("4K")
                                .stbxFont(.caption2, weight: .bold)
                                .padding(.horizontal, 7)
                                .padding(.vertical, 3)
                                .background(.ultraThinMaterial, in: Capsule())
                        }
                    }
                    Spacer()
                    if let pct = progressPercent, pct > 0 {
                        GeometryReader { geo in
                            ZStack(alignment: .leading) {
                                Rectangle().fill(Color.white.opacity(0.2))
                                Rectangle()
                                    .fill(Theme.accent)
                                    .frame(width: geo.size.width * min(1, pct / 100))
                            }
                        }
                        .frame(height: 3)
                    }
                }
                .padding(8)
            }
            .aspectRatio(2 / 3, contentMode: .fit)
            .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
            .overlay(
                RoundedRectangle(cornerRadius: 16, style: .continuous)
                    .stroke(Color.white.opacity(0.10), lineWidth: 0.5)
            )

            VStack(alignment: .leading, spacing: 2) {
                Text(item.canonicalTitle)
                    .stbxFont(.subheadline, weight: .semibold)
                    .lineLimit(1)
                    .foregroundStyle(.primary)

                HStack(spacing: 6) {
                    if let year = item.year, !year.isEmpty {
                        Text(year)
                            .monospacedDigit()
                    }
                    if item.isSeries {
                        Text("Series")
                    }
                }
                .stbxFont(.caption)
                .foregroundStyle(.secondary)
            }
        }
    }

    private var posterPlaceholder: some View {
        VStack(spacing: 8) {
            Image(systemName: item.isSeries ? "tv.fill" : "film.fill")
                .font(.largeTitle)
                .foregroundStyle(.white.opacity(0.7))
            Text(item.canonicalTitle)
                .stbxFont(.caption, weight: .semibold)
                .multilineTextAlignment(.center)
                .lineLimit(3)
                .foregroundStyle(.white.opacity(0.85))
                .padding(.horizontal, 8)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
    }
}

public struct PortalProfileToolbarMenu: View {
    @Bindable public var appState: STBXAppState

    public init(appState: STBXAppState) {
        self.appState = appState
    }

    public var body: some View {
        Menu {
            Section("Portals") {
                ForEach(appState.profiles) { profile in
                    Button {
                        Task { await appState.switchProfile(profile) }
                    } label: {
                        Label(
                            profile.name,
                            systemImage: profile.id == appState.activeProfile?.id ? "checkmark.circle.fill" : "server.rack"
                        )
                    }
                }
            }
            Divider()
            Button("Add Portal", systemImage: "plus") {
                appState.showOnboarding = true
            }
            Button("Settings", systemImage: "gearshape") {
                appState.showSettings = true
            }
        } label: {
            // The toolbar supplies the glass; a second surface here would be glass on glass.
            HStack(spacing: 6) {
                Image(systemName: appState.isDemoActive ? "sparkles.tv" : "antenna.radiowaves.left.and.right")
                    .font(.caption.weight(.semibold))
                Text(appState.activeProfile?.name ?? "Portal")
                    .stbxFont(.caption, weight: .semibold)
                    .lineLimit(1)
                    .truncationMode(.tail)
                    .frame(maxWidth: 150)
                    .fixedSize(horizontal: true, vertical: false)
            }
            .padding(.horizontal, 4)
        }
        .accessibilityLabel("Portal: \(appState.activeProfile?.name ?? "none"). Switch portal or open Settings")
    }
}

public struct MiniPlayerAccessoryView: View {
    @Bindable public var appState: STBXAppState
    /// Inline beside a shrunken tab bar: title and play/pause only.
    public var compact: Bool

    public init(appState: STBXAppState, compact: Bool = false) {
        self.appState = appState
        self.compact = compact
    }

    public var body: some View {
        if let channel = appState.playback.currentChannel {
            let info = ChannelBrandingParser.parse(channel)
            HStack(spacing: 12) {
                Button {
                    appState.playback.isFullScreenPresented = true
                } label: {
                    HStack(spacing: 10) {
                        ZStack {
                            Theme.placeholder
                            Image(systemName: appState.playback.currentMediaType == .live ? info.sportSymbol : "film.fill")
                                .font(.caption.weight(.semibold))
                                .foregroundStyle(.white)
                        }
                        .frame(width: 44, height: 30)
                        .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))

                        VStack(alignment: .leading, spacing: 1) {
                            Text(appState.playback.activeEpisode.map { "S\($0.seasonNumber)E\($0.episodeNumber) • \($0.name)" } ?? info.cleanName)
                                .stbxFont(.subheadline, weight: .semibold)
                                .lineLimit(1)
                                .foregroundStyle(.primary)

                            if !compact {
                            Text(appState.playback.currentMediaType == .live ? "Live • \(info.displayInfo)" : "Now Playing")
                                .stbxFont(.caption2)
                                .lineLimit(1)
                                .foregroundStyle(.secondary)
                            }
                        }
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)

                Button {
                    appState.playback.togglePlayPause()
                } label: {
                    Image(systemName: appState.playback.isPlaying ? "pause.fill" : "play.fill")
                        .font(.body.weight(.semibold))
                        .frame(width: 44, height: 44)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(appState.playback.isPlaying ? "Pause" : "Play")

                if !compact {
                    Button {
                        appState.playback.stopAndClear()
                    } label: {
                        Image(systemName: "xmark")
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(.secondary)
                            .frame(width: 44, height: 44)
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel("Close Mini Player")
                }
            }
            .padding(.horizontal, 12)
            .padding(.vertical, 6)
        }
    }
}
