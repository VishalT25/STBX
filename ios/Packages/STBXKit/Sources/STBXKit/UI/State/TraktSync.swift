import Foundation

/// How the app's playback, bookmarks and watched marks reach Trakt, and come back.
extension STBXAppState {
    func refreshTrakt() async {
        guard TraktService.isConfigured, await TraktService.shared.isSignedIn else {
            trakt = nil
            return
        }
        // Keep what we had if Trakt can't be reached.
        trakt = (try? await TraktService.shared.library()) ?? trakt ?? TraktLibrary()
    }

    func signOutOfTrakt() async {
        await TraktService.shared.signOut()
        trakt = nil
    }

    func traktItem(_ channel: StalkerChannel, episode: StalkerSeriesEpisode?) -> TraktItem {
        let title = TraktTitle(portalName: channel.name, year: channel.year)
        guard let episode else { return .movie(title) }
        return .episode(title, season: episode.seasonNumber, number: episode.episodeNumber)
    }

    func scrobble(_ action: ScrobbleAction, _ channel: StalkerChannel, episode: StalkerSeriesEpisode?, percent: Double) {
        guard trakt != nil, !isDemoActive else { return }
        let item = traktItem(channel, episode: episode)
        if action == .stop {
            if percent >= 80 { trakt?.watched.insert(item.key) }
            trakt?.progress[item.key] = percent < 80 ? percent : nil
        }
        Task { await TraktService.shared.scrobble(action, item, percent: percent) }
    }

    /// Where Trakt says this was left, as a fraction, for something started on another device.
    func traktResumeFraction(_ channel: StalkerChannel, episode: StalkerSeriesEpisode?) -> Double? {
        trakt?.progress[traktItem(channel, episode: episode).key].map { $0 / 100 }
    }

    /// Ticks off episodes watched elsewhere. Anything this device already knows about wins.
    func importTraktWatched(into show: StalkerChannel, episodes: [StalkerSeriesEpisode]) {
        guard let trakt else { return }
        let seen = episodes.filter { episode in
            episodeMark(seriesID: show.id, episode: episode) == nil
                && trakt.watched.contains(traktItem(show, episode: episode).key)
        }
        if !seen.isEmpty { setWatched(true, seriesID: show.id, episodes: seen, tellingTrakt: false) }
    }

    func tellTrakt(watched: Bool, seriesID: String, episodes: [StalkerSeriesEpisode]) {
        guard trakt != nil, !isDemoActive,
              let show = library.byID[seriesID] ?? favoriteChannel(seriesID) ?? historyChannel(seriesID) else { return }
        let title = TraktTitle(portalName: show.name, year: show.year)
        let numbers = episodes.map { (season: $0.seasonNumber, number: $0.episodeNumber) }
        Task { await TraktService.shared.setWatched(watched, show: title, episodes: numbers) }
    }

    func tellTrakt(bookmarked: Bool, _ channel: StalkerChannel, mediaType: MediaType) {
        guard trakt != nil, !isDemoActive, mediaType != .live else { return }
        let title = TraktTitle(portalName: channel.name, year: channel.year)
        let listing: TraktListing = mediaType == .series ? .show(title) : .movie(title)
        trakt?.watchlist.removeAll { $0.title.key == title.key }
        if bookmarked { trakt?.watchlist.insert(listing, at: 0) }
        Task { await TraktService.shared.setWatchlisted(bookmarked, listing) }
    }

    private func favoriteChannel(_ id: String) -> StalkerChannel? {
        favorites.first { $0.channelID == id }?.channelPayloadJSON.flatMap { try? JSONDecoder().decode(StalkerChannel.self, from: $0) }
    }

    private func historyChannel(_ id: String) -> StalkerChannel? {
        history.first { $0.channelID == id }.flatMap { try? JSONDecoder().decode(StalkerChannel.self, from: $0.channelPayloadJSON) }
    }
}
