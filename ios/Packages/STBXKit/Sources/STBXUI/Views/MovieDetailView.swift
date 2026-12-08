import STBXCore
import SwiftUI

/// The real IMDb score, shown only when there is one.
public struct RatingsCardView: View {
    public let ratings: MediaRatings

    public init(ratings: MediaRatings) {
        self.ratings = ratings
    }

    public var body: some View {
        HStack(spacing: 6) {
            Image(systemName: "star.fill")
                .foregroundStyle(.yellow)
            Text("\(ratings.imdb) IMDb")
                .stbxFont(.subheadline, weight: .semibold)
                .monospacedDigit()
        }
        .accessibilityElement(children: .combine)
        .accessibilityLabel("IMDb rating \(ratings.imdb) out of 10")
    }
}

/// The row that opens a title's version menu.
struct VersionMenuLabel: View {
    let value: String

    var body: some View {
        HStack {
            Text("Version").foregroundStyle(.secondary)
            Spacer()
            Text(value)
            Image(systemName: "chevron.up.chevron.down").font(.caption.weight(.semibold))
        }
        .stbxFont(.body, weight: .medium)
        .foregroundStyle(.primary)
        .padding(.horizontal, 18)
        .frame(minHeight: 52)
        .stbxGlassSurface(in: Capsule(), interactive: true)
    }
}

public struct MovieDetailView: View {
    @Bindable public var appState: STBXAppState
    public let media: UnifiedMediaItem

    @State private var selectedEditionIndex: Int = 0
    @State private var ratings: MediaRatings?
    @State private var versions: [MovieVersion] = []
    @State private var chosenID: String?
    @State private var isFindingVersions = false

    @Environment(\.verticalSizeClass) private var heightClass

    public init(appState: STBXAppState, media: UnifiedMediaItem, initialEditionIndex: Int = 0) {
        self.appState = appState
        self.media = media
        self._selectedEditionIndex = State(initialValue: initialEditionIndex)
    }

    private var activeEdition: MediaEdition {
        let safeIdx = min(max(0, selectedEditionIndex), max(0, media.editions.count - 1))
        return media.editions[safeIdx]
    }

    private var choiceKey: String { "stbx_version_\(media.canonicalId)" }

    /// The remembered pick; otherwise a working version in this page's language, 1080p first.
    private var chosen: MovieVersion? {
        if let id = chosenID, let version = versions.first(where: { $0.id == id }) { return version }
        let working = versions.filter { !appState.brokenFiles.contains($0.channel.cmd) }
        let inLanguage = working.filter { $0.language == activeEdition.language.name }
        let pool = inLanguage.isEmpty ? working : inLanguage
        return pool.first { $0.quality == "1080p" } ?? pool.first ?? versions.first
    }

    private func play() {
        let channel = chosen?.channel ?? activeEdition.channel
        let others = chosen.map { picked in
            versions.filter {
                $0.id != picked.id && $0.language == picked.language && !appState.brokenFiles.contains($0.channel.cmd)
            }.map(\.channel)
        } ?? []
        let progress = appState.progressFor(mediaId: channel.id)
        Task {
            await appState.playChannel(
                channel, mediaType: .vod, resumeSeconds: progress?.currentTime, alternates: others
            )
        }
    }

    @ViewBuilder
    private var versionPicker: some View {
        if let chosen, versions.count > 1 {
            let languages = Array(Set(versions.map(\.language))).sorted {
                ($0 == chosen.language ? "" : $0) < ($1 == chosen.language ? "" : $1)
            }
            Menu {
                ForEach(languages, id: \.self) { language in
                    Section(language) {
                        let inLanguage = versions.filter { $0.language == language }
                        ForEach(Array(inLanguage.enumerated()), id: \.element.id) { index, version in
                            Button {
                                chosenID = version.id
                                UserDefaults.standard.set(version.id, forKey: choiceKey)
                            } label: {
                                // Number identical labels so each stays choosable.
                                let twins = inLanguage.prefix(index).filter { $0.quality == version.quality }.count
                                let name = version.quality + (twins > 0 ? " (\(twins + 1))" : "")
                                    + (appState.brokenFiles.contains(version.channel.cmd) ? " · didn't play" : "")
                                if version.id == chosen.id {
                                    Label(name, systemImage: "checkmark")
                                } else {
                                    Text(name)
                                }
                            }
                        }
                    }
                }
            } label: {
                VersionMenuLabel(value: chosen.label)
            }
            .tint(.primary)
        } else if isFindingVersions {
            HStack(spacing: 8) {
                ProgressView()
                Text("Looking for other versions").stbxFont(.footnote).foregroundStyle(.secondary)
            }
        }
    }

    public var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                ZStack(alignment: .bottomLeading) {
                    Theme.placeholder
                        .overlay { Artwork(url: media.logo).blur(radius: 30).opacity(0.7) }
                        .overlay(alignment: .topTrailing) {
                            Artwork(url: media.logo)
                                .frame(width: heightClass == .compact ? 96 : 108, height: heightClass == .compact ? 144 : 162)
                                .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                                .padding(20)
                        }
                        .frame(height: heightClass == .compact ? 190 : 280)
                        
                    LinearGradient(
                        colors: [.clear, appState.themeStore.canvasTone.backgroundColor],
                        startPoint: .top,
                        endPoint: .bottom
                    )

                    VStack(alignment: .leading, spacing: 10) {
                        Text(media.canonicalTitle)
                            .stbxFont(.display)

                        let meta = [media.year, chosen?.quality ?? activeEdition.quality, media.genres]
                            .compactMap { $0?.nilIfBlank }
                        if !meta.isEmpty {
                            Text(meta.joined(separator: " · "))
                                .stbxFont(.subheadline)
                                .monospacedDigit()
                                .foregroundStyle(.secondary)
                        }
                    }
                    .padding(20)
                }
                // Sideways the header can't reach the screen edges, so it becomes a card.
                .clipShape(RoundedRectangle(cornerRadius: heightClass == .compact ? 18 : 0, style: .continuous))
                .padding(.horizontal, heightClass == .compact ? 20 : 0)

                VStack(alignment: .leading, spacing: 18) {
                    STBXGlassContainer(spacing: 12) {
                        Button(action: play) {
                            Label("Play", systemImage: "play.fill")
                                .stbxFont(.headline)
                                .frame(maxWidth: .infinity)
                                .padding(.vertical, 6)
                        }
                        .stbxGlassButton(prominent: true)

                        let isFav = appState.isFavorite(activeEdition.channel.id)
                        Button {
                            appState.toggleFavorite(activeEdition.channel, mediaType: .vod)
                        } label: {
                            Image(systemName: isFav ? "bookmark.fill" : "bookmark")
                                .font(.headline)
                                .frame(width: 44, height: 44)
                        }
                        .stbxGlassButton(prominent: false)
                        .accessibilityLabel(isFav ? "Remove from Watchlist" : "Add to Watchlist")
                    }

                    versionPicker

                    if let ratings {
                        RatingsCardView(ratings: ratings)
                    }

                    if let descr = media.description, !descr.isEmpty {
                        Text(descr)
                            .stbxFont(.body)
                            .foregroundStyle(.secondary)
                            .lineSpacing(3)
                            .frame(maxWidth: 640, alignment: .leading)
                    }
                }
                // A readable column on iPad, not buttons a screen wide.
                .frame(maxWidth: 720, alignment: .leading)
                .padding(.horizontal, 20)
                .padding(.bottom, 32)
            }
        }
        .background(appState.themeStore.canvasTone.backgroundColor)
        .navigationTitle(media.canonicalTitle)
        .navigationBarTitleDisplayMode(.inline)
        .task {
            chosenID = UserDefaults.standard.string(forKey: choiceKey)
            isFindingVersions = true
            versions = await appState.versions(of: media)
            isFindingVersions = false
        }
        .task {
            ratings = await RatingsService.shared.getMediaRatings(
                title: media.canonicalTitle,
                year: media.year,
                isSeries: false
            )
        }
    }
}
