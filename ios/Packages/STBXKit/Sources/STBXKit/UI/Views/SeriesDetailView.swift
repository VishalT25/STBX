import SwiftUI

struct SeriesDetailView: View {
    @Bindable var appState: STBXAppState
    let media: UnifiedMediaItem

    @State private var seasons: [StalkerSeriesSeason] = []
    @State private var selectedSeasonNumber: Int = 1
    @State private var ratings: MediaRatings?
    @State private var scores: [EpisodeScore] = []
    @State private var showsRatings = false
    @State private var isLoading: Bool = true
    @State private var loadError: String?
    @State private var loadAttempt: Int = 0
    /// The provider often lists a show several times (languages, re-uploads).
    @State private var uploads: [StalkerChannel] = []
    @State private var chosen: StalkerChannel?

    @Environment(\.verticalSizeClass) private var heightClass

    init(appState: STBXAppState, media: UnifiedMediaItem) {
        self.appState = appState
        self.media = media
        let saved = UserDefaults.standard.data(forKey: Self.choiceKey(media))
        _chosen = State(initialValue: saved.flatMap { try? JSONDecoder().decode(StalkerChannel.self, from: $0) })
    }

    private static func choiceKey(_ media: UnifiedMediaItem) -> String { "stbx_show_\(media.canonicalId)" }

    /// The version being browsed and played.
    private var show: StalkerChannel { chosen ?? media.primaryEdition }

    private var choice: Binding<String> {
        Binding {
            show.id
        } set: { id in
            guard id != show.id, let picked = uploads.first(where: { $0.id == id }) else { return }
            chosen = picked
            UserDefaults.standard.set(try? JSONEncoder().encode(picked), forKey: Self.choiceKey(media))
            seasons = []
            isLoading = true
        }
    }

    /// "English", then "English (2)" for a second upload in the same language.
    private func versionName(_ upload: StalkerChannel) -> String {
        let language = MediaNormalization.statedLanguage(upload.name)
        let twins = uploads.prefix { $0.id != upload.id }
            .filter { MediaNormalization.statedLanguage($0.name) == language }.count
        return twins > 0 ? "\(language) (\(twins + 1))" : language
    }

    @ViewBuilder
    private var versionPicker: some View {
        if uploads.count > 1 {
            Menu {
                Picker("Version", selection: choice) {
                    ForEach(uploads) { Text(versionName($0)).tag($0.id) }
                }
            } label: {
                VersionMenuLabel(value: versionName(show))
            }
            .tint(.primary)
        }
    }

    private var activeSeason: StalkerSeriesSeason? {
        seasons.first { $0.seasonNumber == selectedSeasonNumber } ?? seasons.first
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 20) {
                headerStage

                VStack(alignment: .leading, spacing: 18) {
                    if let target = upNext {
                        STBXGlassContainer(spacing: 12) {
                            let resuming = mark(target).map { !$0.watched && $0.position > 0 } ?? false
                            Button {
                                play(target)
                            } label: {
                                Label("\(resuming ? "Resume" : "Play") S\(target.seasonNumber) E\(target.episodeNumber)", systemImage: "play.fill")
                                    .stbxFont(.headline)
                                    .frame(maxWidth: .infinity)
                                    .padding(.vertical, 6)
                            }
                            .stbxGlassButton(prominent: true)

                            let isFav = appState.isFavorite(media.primaryEdition.id)
                            Button {
                                appState.toggleFavorite(media.primaryEdition, mediaType: .series)
                            } label: {
                                Image(systemName: isFav ? "bookmark.fill" : "bookmark")
                                    .font(.headline)
                                    .frame(width: 44, height: 44)
                            }
                            .stbxGlassButton(prominent: false)
                        }
                    }

                    versionPicker

                    if let ratings {
                        RatingsCardView(ratings: ratings)
                    }

                    if isLoading {
                        ProgressView("Loading Seasons…")
                            .frame(maxWidth: .infinity, minHeight: 160)
                    } else if let loadError {
                        ContentUnavailableView {
                            Label("Couldn't Load Episodes", systemImage: "exclamationmark.triangle")
                        } description: {
                            Text(loadError)
                        } actions: {
                            Button("Try Again") {
                                isLoading = true
                                loadAttempt += 1
                            }
                        }
                    } else {
                        // Only offered when real scores exist.
                        if !scores.isEmpty {
                            Picker("Show", selection: $showsRatings) {
                                Text("Episodes").tag(false)
                                Text("Ratings").tag(true)
                            }
                            .pickerStyle(.segmented)
                        }
                        if showsRatings {
                            EpisodeRatingsChart(scores: scores, play: playAction)
                        } else {
                            episodesSection
                        }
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
            scores = await RatingsService.shared.episodeScores(title: media.canonicalTitle)
        }
        .task {
            var found = await appState.uploads(of: media)
            // A remembered version stays listed even if this search missed it.
            if let chosen, !found.contains(where: { $0.id == chosen.id }) { found.append(chosen) }
            uploads = found
        }
        .task(id: "\(show.id) \(loadAttempt)") {
            ratings = await RatingsService.shared.getMediaRatings(
                title: media.canonicalTitle,
                year: media.year,
                isSeries: true
            )
            do {
                loadError = nil
                let loaded = try await appState.fetchSeriesDetails(for: show.id)
                guard !Task.isCancelled else { return }
                seasons = loaded
                appState.importTraktWatched(into: show, episodes: loaded.flatMap(\.episodes))
                if let season = upNext?.seasonNumber ?? loaded.first?.seasonNumber {
                    selectedSeasonNumber = season
                }
            } catch is CancellationError {
                return
            } catch {
                seasons = []
                loadError = error.localizedDescription
            }
            isLoading = false
        }
    }

    private var headerStage: some View {
        ZStack(alignment: .bottomLeading) {
            Theme.placeholder
                .overlay { Artwork(url: media.logo).blur(radius: 30).opacity(0.7) }
                .overlay(alignment: .topTrailing) {
                    Artwork(url: media.logo)
                        .frame(width: heightClass == .compact ? 96 : 108, height: heightClass == .compact ? 144 : 162)
                        .clipShape(RoundedRectangle(cornerRadius: 12, style: .continuous))
                        .padding(20)
                }
                .frame(height: heightClass == .compact ? 190 : 240)

            LinearGradient(
                colors: [.clear, appState.themeStore.canvasTone.backgroundColor],
                startPoint: .top,
                endPoint: .bottom
            )

            VStack(alignment: .leading, spacing: 8) {
                Text(media.canonicalTitle)
                    .stbxFont(.display)
                if !seasons.isEmpty {
                    Text(seasons.count == 1 ? "1 season" : "\(seasons.count) seasons")
                        .stbxFont(.subheadline)
                        .foregroundStyle(.secondary)
                }
                if let descr = media.description, !descr.isEmpty {
                    Text(descr)
                        .stbxFont(.subheadline)
                        .foregroundStyle(.secondary)
                        .lineLimit(2)
                }
            }
            .padding(20)
        }
        // Sideways the header can't reach the screen edges, so it becomes a card.
        .clipShape(RoundedRectangle(cornerRadius: heightClass == .compact ? 18 : 0, style: .continuous))
        .padding(.horizontal, heightClass == .compact ? 20 : 0)
    }

    /// Progress follows the show across versions: the latest mark for an episode wins.
    private func mark(_ episode: StalkerSeriesEpisode) -> EpisodeMark? {
        let ids = Set((media.editions.map(\.channel) + uploads + [show]).map(\.id))
        return ids.compactMap { appState.episodeMark(seriesID: $0, episode: episode) }
            .max { $0.updatedAt < $1.updatedAt }
    }

    private var allEpisodes: [StalkerSeriesEpisode] { seasons.flatMap(\.episodes) }

    private var upNext: StalkerSeriesEpisode? {
        let episodes = allEpisodes
        var seen: [Int: (watched: Bool, updatedAt: Date)] = [:]
        for (index, episode) in episodes.enumerated() {
            if let mark = mark(episode) { seen[index] = (mark.watched, mark.updatedAt) }
        }
        return UpNext.index(count: episodes.count, seen: seen).map { episodes[$0] }
    }

    private func play(_ episode: StalkerSeriesEpisode) {
        let mark = mark(episode)
        Task {
            await appState.playChannel(
                show,
                mediaType: .series,
                resumeSeconds: mark?.watched == false ? mark?.position : nil,
                episode: episode
            )
        }
    }

    private var episodesSection: some View {
        let next = upNext
        return VStack(alignment: .leading, spacing: 14) {
            if seasons.count > 1 {
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) {
                        ForEach(seasons) { season in
                            let selected = season.seasonNumber == selectedSeasonNumber
                            let finished = season.episodes.allSatisfy { mark($0)?.watched == true }
                            Button {
                                selectedSeasonNumber = season.seasonNumber
                            } label: {
                                HStack(spacing: 5) {
                                    Text(season.name)
                                    if finished { Image(systemName: "checkmark") }
                                }
                                .stbxFont(.subheadline, weight: selected ? .semibold : .regular)
                                .padding(.horizontal, 14)
                                .padding(.vertical, 7)
                            }
                            .stbxGlassButton(prominent: selected)
                            .accessibilityValue(finished ? "Watched" : "")
                        }
                    }
                }
            }

            if let season = activeSeason {
                ForEach(season.episodes) { episode in
                    episodeRow(episode, isNext: episode.id == next?.id)
                }
            }
        }
    }

    private func episodeRow(_ episode: StalkerSeriesEpisode, isNext: Bool) -> some View {
        let mark = mark(episode)
        let watched = mark?.watched == true
        let partial = !watched && (mark?.position ?? 0) > 0

        return Button {
            play(episode)
        } label: {
            HStack(spacing: 14) {
                ZStack(alignment: .bottom) {
                    Theme.placeholder
                    Text("E\(episode.episodeNumber)")
                        .stbxFont(.headline, weight: .bold)
                        .monospacedDigit()
                        .foregroundStyle(.white.opacity(watched ? 0.5 : 1))
                        .frame(maxWidth: .infinity, maxHeight: .infinity)
                    if partial, let mark {
                        ProgressView(value: mark.fraction)
                            .tint(.white)
                            .padding(.horizontal, 6)
                            .padding(.bottom, 4)
                    }
                }
                .frame(width: 96, height: 54)
                .clipShape(RoundedRectangle(cornerRadius: 10, style: .continuous))

                VStack(alignment: .leading, spacing: 4) {
                    Text(episode.name)
                        .stbxFont(.subheadline, weight: .semibold)
                        .foregroundStyle(watched ? .secondary : .primary)
                        .lineLimit(1)
                    if partial, let mark {
                        Text("\(max(1, Int((mark.duration - mark.position) / 60))) min left")
                            .stbxFont(.caption)
                            .foregroundStyle(Theme.accent)
                    } else if isNext {
                        Text("Up next")
                            .stbxFont(.caption, weight: .semibold)
                            .foregroundStyle(Theme.accent)
                    } else if let seconds = episode.durationSeconds, seconds > 0 {
                        Text("\(seconds / 60) min")
                            .stbxFont(.caption)
                            .foregroundStyle(.secondary)
                    }
                }
                Spacer()
                Image(systemName: watched ? "checkmark.circle.fill" : "play.circle.fill")
                    .font(.title2)
                    .foregroundStyle(watched ? AnyShapeStyle(.secondary) : AnyShapeStyle(Theme.accent))
            }
            .padding(10)
            .stbxGlassSurface(in: RoundedRectangle(cornerRadius: 14, style: .continuous))
            .overlay {
                RoundedRectangle(cornerRadius: 14, style: .continuous)
                    .strokeBorder(Theme.accent, lineWidth: isNext ? 1.5 : 0)
            }
        }
        .buttonStyle(.plain)
        .contentShape(.contextMenuPreview, RoundedRectangle(cornerRadius: 14, style: .continuous))
        .accessibilityValue(watched ? "Watched" : partial ? "Partly watched" : "")
        .contextMenu {
            Button(watched ? "Mark as Unwatched" : "Mark as Watched", systemImage: watched ? "circle" : "checkmark.circle") {
                appState.setWatched(!watched, seriesID: show.id, episodes: [episode])
            }
            Button("Mark This and Earlier as Watched", systemImage: "checkmark.circle.badge.questionmark") {
                let all = allEpisodes
                guard let index = all.firstIndex(where: { $0.id == episode.id }) else { return }
                appState.setWatched(true, seriesID: show.id, episodes: Array(all[...index]))
            }
        }
    }

    private func playAction(_ score: EpisodeScore) -> (() -> Void)? {
        guard let episode = seasons.first(where: { $0.seasonNumber == score.season })?
            .episodes.first(where: { $0.episodeNumber == score.number }) else { return nil }
        return {
            Task { await appState.playChannel(show, mediaType: .series, episode: episode) }
        }
    }
}
