import AVFoundation
import Foundation
import Observation
import SwiftData
import SwiftUI

enum STBXTab: Hashable, Sendable {
    case home
    case live
    case library
    case saved
    case search
    case genre(String)
}

enum PreviewSource {
    case item(AVPlayerItem)
    case unavailable(String)
}

struct LibraryIndex {
    var movies: [UnifiedMediaItem] = []
    var series: [UnifiedMediaItem] = []
    var byID: [String: StalkerChannel] = [:]

    init() {}

    init(vod: [StalkerChannel], series seriesItems: [StalkerChannel]) {
        movies = MediaNormalization.groupByCanonicalTitle(vod.filter { !$0.isSeries })
        series = MediaNormalization.groupByCanonicalTitle(seriesItems + vod.filter(\.isSeries))
        byID = Dictionary((vod + seriesItems).map { ($0.id, $0) }, uniquingKeysWith: { first, _ in first })
    }
}

@MainActor
@Observable
final class STBXAppState {
    var selectedTab: STBXTab = .home
    var themeStore = STBXThemeStore()
    var playback = PlaybackCoordinator()

    var profiles: [PortalProfile] = []
    var activeProfile: PortalProfile?

    var liveGenres: [StalkerGenre] = []
    var selectedGenreId: String = "all"
    var liveChannels: [StalkerChannel] = []
    var isLoadingLive: Bool = false
    /// Schedules by channel id, filled as guide rows appear.
    private(set) var guide: [String: GuideRow] = [:]
    /// Nil until Trakt is connected.
    var trakt: TraktLibrary?

    var vodCategories: [StalkerGenre] = []
    var selectedVodCategoryId: String = "all"
    var vodItems: [StalkerChannel] = [] {
        didSet { library = LibraryIndex(vod: vodItems, series: seriesItems) }
    }
    var isLoadingVod: Bool = false

    var seriesCategories: [StalkerGenre] = []
    var selectedSeriesCategoryId: String = "all"
    var seriesItems: [StalkerChannel] = [] {
        didSet { library = LibraryIndex(vod: vodItems, series: seriesItems) }
    }
    /// Next portal page to fetch per catalog; nil once everything has been loaded.
    private var nextVodPage: Int?
    private var nextSeriesPage: Int?
    private var isLoadingMore = false
    /// Grouped titles, rebuilt only when the catalog changes rather than on every render.
    private(set) var library = LibraryIndex()
    var isLoadingSeries: Bool = false

    var favorites: [FavoriteItem] = [] {
        didSet { favoriteIDs = Set(favorites.map(\.channelID)) }
    }
    private var favoriteIDs: Set<String> = []
    /// The active portal's secrets, so the keychain isn't read for every request.
    @ObservationIgnored private var identity: (profile: String, value: PortalSecretIdentity?)?
    var history: [HistoryItem] = []
    var watchProgress: [WatchProgress] = []
    var episodeMarks: [String: EpisodeMark] = [:]

    var showOnboarding: Bool = false
    var showSettings: Bool = false
    var sessionConflictMessage: String?
    var statusBannerError: String?

    private var modelContext: ModelContext?
    private var didBootstrap = false

    init() {
        // Artwork loads through URLSession.shared; give its disk cache room for posters.
        URLCache.shared = URLCache(memoryCapacity: 8 << 20, diskCapacity: 200 << 20)
        playback.onSaveWatchProgress = { [weak self] channel, current, duration in
            self?.saveWatchProgress(channel: channel, currentTime: current, duration: duration)
        }
        playback.onScrobble = { [weak self] action, channel, episode, percent in
            self?.scrobble(action, channel, episode: episode, percent: percent)
        }
        playback.onNextTrack = { [weak self] in
            Task { await self?.zapChannel(delta: 1) }
        }
        playback.onPreviousTrack = { [weak self] in
            Task { await self?.zapChannel(delta: -1) }
        }
    }

    var isDemoActive: Bool {
        activeProfile?.isDemo ?? true
    }

    func currentConfig() -> PortalRequestConfig? {
        guard let profile = activeProfile else { return nil }
        let secret = secrets(for: profile)
        let mac = secret?.macAddress ?? DemoCatalog.defaultDemoMac
        return PortalRequestConfig(
            portalURL: profile.portalURL,
            macAddress: mac,
            serialNumber: secret?.serialNumber,
            deviceId: secret?.deviceId,
            deviceId2: secret?.deviceId2,
            signature: secret?.signature,
            hwVersion: profile.hwVersion,
            stbType: profile.stbType,
            sendHWInfo: profile.sendHWInfo,
            allowInsecureTLS: profile.trustsInvalidCertificate,
            autoRefreshExpiredSession: themeStore.autoRefreshExpiredSession
        )
    }

    func activeMacAddress() -> String {
        guard let profile = activeProfile else { return DemoCatalog.defaultDemoMac }
        return secrets(for: profile)?.macAddress ?? DemoCatalog.defaultDemoMac
    }

    private func secrets(for profile: PortalProfile) -> PortalSecretIdentity? {
        if let identity, identity.profile == profile.id { return identity.value }
        let value = KeychainStore.load(PortalSecretIdentity.self, for: profile.id)
        identity = (profile.id, value)
        return value
    }

    // MARK: - Bootstrap & Persistence

    func bootstrapIfNeeded(context: ModelContext) async {
        guard !didBootstrap else { return }
        didBootstrap = true
        self.modelContext = context

        loadProfilesFromStore()
        if profiles.isEmpty {
            let demo = PortalProfile.makeDemoProfile()
            context.insert(demo)
            KeychainStore.save(PortalSecretIdentity(macAddress: DemoCatalog.defaultDemoMac), for: demo.id)
            try? context.save()
            loadProfilesFromStore()
        }

        if let active = profiles.first(where: \.isActive) ?? profiles.first {
            activeProfile = active
        }

        if !themeStore.hasOnboarded {
            showOnboarding = true
        }

        reloadSavedCollections()
        async let sync: Void = refreshTrakt()
        await loadAllCatalogs()
        await sync
    }

    func loadProfilesFromStore() {
        guard let modelContext else { return }
        let descriptor = FetchDescriptor<PortalProfile>(sortBy: [SortDescriptor(\.createdAt)])
        profiles = (try? modelContext.fetch(descriptor)) ?? []
    }

    func reloadSavedCollections() {
        guard let modelContext, let profileId = activeProfile?.id else { return }
        let favDesc = FetchDescriptor<FavoriteItem>(
            predicate: #Predicate { $0.profileID == profileId },
            sortBy: [SortDescriptor(\.createdAt, order: .reverse)]
        )
        favorites = (try? modelContext.fetch(favDesc)) ?? []

        let histDesc = FetchDescriptor<HistoryItem>(
            predicate: #Predicate { $0.profileID == profileId },
            sortBy: [SortDescriptor(\.watchedAt, order: .reverse)]
        )
        history = (try? modelContext.fetch(histDesc)) ?? []

        let progDesc = FetchDescriptor<WatchProgress>(
            predicate: #Predicate { $0.profileID == profileId },
            sortBy: [SortDescriptor(\.lastWatchedAt, order: .reverse)]
        )
        watchProgress = (try? modelContext.fetch(progDesc)) ?? []

        let markDesc = FetchDescriptor<EpisodeMark>(predicate: #Predicate { $0.profileID == profileId })
        let marks = (try? modelContext.fetch(markDesc)) ?? []
        episodeMarks = Dictionary(marks.map { ($0.key, $0) }, uniquingKeysWith: { first, _ in first })
    }

    func saveAndActivateProfile(
        existingProfile: PortalProfile? = nil,
        name: String,
        portalURL: String,
        macAddress: String,
        serialNumber: String? = nil,
        deviceId: String? = nil,
        deviceId2: String? = nil,
        signature: String? = nil,
        stbType: String = "MAG250",
        hwVersion: String = "1.7-BD-00",
        sendHWInfo: Bool = false,
        trustsInvalidCertificate: Bool = false,
        isDemo: Bool = false
    ) async {
        guard let modelContext else { return }
        for p in profiles { p.isActive = false }

        let target: PortalProfile
        if let existingProfile {
            existingProfile.name = name
            existingProfile.portalURL = portalURL
            existingProfile.stbType = stbType
            existingProfile.hwVersion = hwVersion
            existingProfile.sendHWInfo = sendHWInfo
            existingProfile.trustsInvalidCertificate = trustsInvalidCertificate
            existingProfile.isDemo = isDemo
            existingProfile.isActive = true
            target = existingProfile
        } else {
            let created = PortalProfile(
                name: name,
                portalURL: portalURL,
                stbType: stbType,
                hwVersion: hwVersion,
                sendHWInfo: sendHWInfo,
                trustsInvalidCertificate: trustsInvalidCertificate,
                isDemo: isDemo,
                isActive: true
            )
            modelContext.insert(created)
            target = created
        }

        let secret = PortalSecretIdentity(
            macAddress: macAddress,
            serialNumber: serialNumber,
            deviceId: deviceId,
            deviceId2: deviceId2,
            signature: signature
        )
        KeychainStore.save(secret, for: target.id)
        identity = nil
        try? modelContext.save()

        loadProfilesFromStore()
        activeProfile = target
        showOnboarding = false
        themeStore.hasOnboarded = true
        reloadSavedCollections()
        await StalkerClient.shared.clearCache()
        forgetCatalog()
        await loadAllCatalogs()
    }

    /// Another portal has its own categories and titles. They're only fetched when empty, so
    /// the last portal's have to go first.
    private func forgetCatalog() {
        liveGenres = []
        vodCategories = []
        seriesCategories = []
        liveChannels = []
        vodItems = []
        seriesItems = []
        nextVodPage = nil
        nextSeriesPage = nil
    }

    func switchProfile(_ profile: PortalProfile) async {
        guard let modelContext else { return }
        for p in profiles { p.isActive = (p.id == profile.id) }
        try? modelContext.save()
        activeProfile = profile
        reloadSavedCollections()
        await StalkerClient.shared.clearCache()
        forgetCatalog()
        await loadAllCatalogs()
    }

    /// Out of the demo: back to the viewer's own portal if they have one, otherwise to the
    /// welcome screen, where setup starts.
    func exitDemo() async {
        playback.stopAndClear()
        showSettings = false
        selectedTab = .home
        if let own = profiles.first(where: { !$0.isDemo }) {
            await switchProfile(own)
        } else {
            themeStore.hasOnboarded = false
            showOnboarding = true
        }
    }

    func deleteProfile(_ profile: PortalProfile) async {
        guard let modelContext, profiles.count > 1 else { return }
        let wasActive = profile.id == activeProfile?.id
        KeychainStore.delete(profile.id)
        modelContext.delete(profile)
        try? modelContext.save()
        loadProfilesFromStore()
        if wasActive, let next = profiles.first {
            await switchProfile(next)
        }
    }

    // MARK: - Catalog Loading

    func loadAllCatalogs() async {
        guide = [:]
        await withTaskGroup(of: Void.self) { group in
            group.addTask { await self.loadLiveCatalog(genreId: "all") }
            group.addTask { await self.loadVodCatalog(categoryId: "all") }
            group.addTask { await self.loadSeriesCatalog(categoryId: "all") }
        }
    }

    func loadLiveCatalog(genreId: String? = nil) async {
        let targetGenre = genreId ?? selectedGenreId
        selectedGenreId = targetGenre
        isLoadingLive = true
        defer { isLoadingLive = false }

        if isDemoActive {
            liveGenres = DemoCatalog.genres
            if targetGenre == "all" {
                liveChannels = DemoCatalog.channels
            } else {
                liveChannels = DemoCatalog.channels.filter { $0.tvGenreId == targetGenre }
            }
            return
        }

        guard let config = currentConfig() else { return }
        do {
            if liveGenres.isEmpty {
                liveGenres = try await StalkerClient.shared.getGenres(config: config)
            }
            liveChannels = try await StalkerClient.shared.getChannels(config: config, genreId: targetGenre)
        } catch let err as StalkerError {
            handleStalkerError(err)
        } catch {
            statusBannerError = error.localizedDescription
        }
    }

    func loadVodCatalog(categoryId: String? = nil) async {
        let targetCat = categoryId ?? selectedVodCategoryId
        selectedVodCategoryId = targetCat
        isLoadingVod = true
        defer { isLoadingVod = false }

        if isDemoActive {
            nextVodPage = nil
            vodCategories = DemoCatalog.vodCategories
            vodItems = targetCat == "all"
                ? DemoCatalog.movies
                : DemoCatalog.movies.filter { $0.tvGenreId == targetCat }
            return
        }

        guard let config = currentConfig() else { return }
        do {
            if vodCategories.isEmpty {
                vodCategories = try await StalkerClient.shared.getVodCategories(config: config)
            }
            let batch = try await StalkerClient.shared.getVodItems(config: config, categoryId: targetCat)
            guard selectedVodCategoryId == targetCat else { return }
            vodItems = batch.items
            nextVodPage = batch.hasMore ? 5 : nil
        } catch let err as StalkerError {
            handleStalkerError(err)
        } catch {
            statusBannerError = error.localizedDescription
        }
    }

    func loadSeriesCatalog(categoryId: String? = nil) async {
        let targetCat = categoryId ?? selectedSeriesCategoryId
        selectedSeriesCategoryId = targetCat
        isLoadingSeries = true
        defer { isLoadingSeries = false }

        if isDemoActive {
            nextSeriesPage = nil
            seriesCategories = DemoCatalog.seriesCategories
            seriesItems = targetCat == "all"
                ? DemoCatalog.series
                : DemoCatalog.series.filter { $0.tvGenreId == targetCat }
            return
        }

        guard let config = currentConfig() else { return }
        do {
            if seriesCategories.isEmpty {
                seriesCategories = try await StalkerClient.shared.getSeriesCategories(config: config)
            }
            let batch = try await StalkerClient.shared.getSeriesItems(config: config, categoryId: targetCat)
            guard selectedSeriesCategoryId == targetCat else { return }
            seriesItems = batch.items
            nextSeriesPage = batch.hasMore ? 5 : nil
        } catch let err as StalkerError {
            handleStalkerError(err)
        } catch {
            statusBannerError = error.localizedDescription
        }
    }

    func hasMore(series: Bool) -> Bool {
        !isDemoActive && (series ? nextSeriesPage : nextVodPage) != nil
    }

    /// Appends the next batch of titles; called as the grid nears its end.
    func loadMore(series: Bool) async {
        guard !isLoadingMore, !isDemoActive, let config = currentConfig(),
              let page = series ? nextSeriesPage : nextVodPage else { return }
        isLoadingMore = true
        defer { isLoadingMore = false }
        let category = series ? selectedSeriesCategoryId : selectedVodCategoryId
        do {
            let batch = series
                ? try await StalkerClient.shared.getSeriesItems(config: config, categoryId: category, firstPage: page)
                : try await StalkerClient.shared.getVodItems(config: config, categoryId: category, firstPage: page)
            // The category may have changed while this was in flight.
            guard category == (series ? selectedSeriesCategoryId : selectedVodCategoryId) else { return }
            let known = Set((series ? seriesItems : vodItems).map(\.id))
            let fresh = batch.items.filter { !known.contains($0.id) }
            let next: Int? = batch.hasMore ? page + 4 : nil
            if series {
                nextSeriesPage = next
                if !fresh.isEmpty { seriesItems += fresh }
            } else {
                nextVodPage = next
                if !fresh.isEmpty { vodItems += fresh }
            }
        } catch let err as StalkerError {
            handleStalkerError(err)
        } catch {
            // Leave the page pointer in place; scrolling again retries.
        }
    }

    /// Keeps a schedule for half an hour, so scrolling back and forth costs nothing.
    func loadGuide(for channelId: String) async {
        switch guide[channelId] {
        case .loading: return
        case .loaded(_, let at) where Date().timeIntervalSince(at) < 1800: return
        case .loaded: break
        case nil: guide[channelId] = .loading
        }
        if isDemoActive {
            guide[channelId] = .loaded(DemoCatalog.demoEPG(for: channelId), at: Date())
            return
        }
        // A row flicked past is cancelled here, before it costs the portal a request.
        try? await Task.sleep(for: .milliseconds(150))
        guard !Task.isCancelled, let config = currentConfig() else {
            if guide[channelId] == .loading { guide[channelId] = nil }
            return
        }
        let programs = try? await StalkerClient.shared.getSchedule(config: config, channelId: channelId)
        guide[channelId] = programs.map { .loaded($0, at: Date()) } ?? (Task.isCancelled ? nil : .loaded([], at: Date()))
    }

    func fetchEPG(for channelId: String) async -> [StalkerEPGProgram] {
        if isDemoActive { return DemoCatalog.demoEPG(for: channelId) }
        guard let config = currentConfig() else { return [] }
        // An empty guide is shown as such; never invent programmes for a real portal.
        return (try? await StalkerClient.shared.getShortEPG(config: config, channelId: channelId)) ?? []
    }

    func fetchSeriesDetails(for seriesId: String) async throws -> [StalkerSeriesSeason] {
        if isDemoActive {
            return DemoCatalog.demoSeriesSeasons(for: seriesId)
        }
        guard let config = currentConfig() else { return [] }
        return try await StalkerClient.shared.getSeriesDetails(config: config, seriesId: seriesId)
    }

    func searchCatalog(query: String) async -> [StalkerChannel] {
        let q = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !q.isEmpty else { return [] }
        if isDemoActive {
            let pool = DemoCatalog.channels + DemoCatalog.movies + DemoCatalog.series
            return pool.filter { $0.name.localizedCaseInsensitiveContains(q) }
        }
        guard let config = currentConfig() else { return [] }
        do {
            return try await StalkerClient.shared.searchCatalog(config: config, query: q)
        } catch let err as StalkerError {
            handleStalkerError(err)
            return []
        } catch {
            return []
        }
    }

    // MARK: - Playback & Zapping

    func playChannel(
        _ channel: StalkerChannel,
        mediaType: MediaType,
        resumeSeconds: Double? = nil,
        episode: StalkerSeriesEpisode? = nil,
        alternates: [StalkerChannel] = []
    ) async {
        playback.bufferMode = themeStore.bufferMode
        let cmdToResolve = episode?.cmd ?? channel.cmd
        let resolvedURL: URL

        if isDemoActive {
            guard let url = URL(string: cmdToResolve) else { return }
            resolvedURL = url
        } else {
            guard let config = currentConfig() else { return }
            do {
                resolvedURL = try await StalkerClient.shared.createLink(
                    config: config,
                    cmd: cmdToResolve,
                    isVod: mediaType != .live,
                    movieId: mediaType != .live ? channel.id : nil,
                    seasonId: episode?.seasonId,
                    episodeId: episode?.id
                )
            } catch let err as StalkerError {
                handleStalkerError(err)
                return
            } catch {
                statusBannerError = error.localizedDescription
                return
            }
        }

        recordHistory(channel: channel, mediaType: mediaType)
        await playback.load(
            streamURL: resolvedURL,
            channel: channel,
            mediaType: mediaType,
            macAddress: activeMacAddress(),
            resumeSeconds: resumeSeconds,
            resumeFraction: mediaType == .live || resumeSeconds != nil ? nil : traktResumeFraction(channel, episode: episode),
            episode: episode,
            relink: relinker(
                channel: channel, cmd: cmdToResolve, mediaType: mediaType, episode: episode, alternates: alternates
            )
        )
        playback.isFullScreenPresented = true
    }

    /// A stream for the touch-and-hold preview. Nil while something is already playing, because
    /// portals commonly allow one stream per device and a preview must not cut it off.
    func previewSource(for channel: StalkerChannel) async -> PreviewSource {
        // Only a stream that is actually playing blocks a preview; a paused or failed one doesn't.
        guard !playback.isPlaying else {
            return .unavailable("Pause what's playing to preview. Your provider allows one stream at a time.")
        }
        do {
            let url: URL?
            if isDemoActive {
                url = URL(string: channel.cmd)
            } else if let config = currentConfig() {
                url = try await StalkerClient.shared.createLink(config: config, cmd: channel.cmd)
            } else {
                url = nil
            }
            guard let url else { return .unavailable("No stream link for this channel.") }
            let playable = await PortalStream.prepared(url)
            return .item(PortalStream.item(url: playable, macAddress: activeMacAddress()))
        } catch {
            return .unavailable(error.localizedDescription)
        }
    }

    /// What to try when a stream fails: the other versions of a movie in turn (a provider's file
    /// can be broken), or otherwise one fresh link to the same thing.
    private func relinker(
        channel: StalkerChannel,
        cmd: String,
        mediaType: MediaType,
        episode: StalkerSeriesEpisode?,
        alternates: [StalkerChannel]
    ) -> @MainActor () async -> URL? {
        var current = cmd
        var queue = alternates.isEmpty ? [channel] : alternates
        let switching = !alternates.isEmpty
        return { [weak self] in
            guard let self, !self.isDemoActive, let config = self.currentConfig(), !queue.isEmpty else { return nil }
            if switching { self.markBroken(current) }
            let next = queue.removeFirst()
            current = switching ? next.cmd : cmd
            await StalkerClient.shared.clearCache()
            return try? await StalkerClient.shared.createLink(
                config: config,
                cmd: current,
                isVod: mediaType != .live,
                movieId: mediaType != .live ? next.id : nil,
                seasonId: episode?.seasonId,
                episodeId: episode?.id
            )
        }
    }

    func recallLastChannel() async {
        guard let prev = playback.previousChannel else { return }
        await playChannel(prev, mediaType: .live)
    }

    func zapChannel(delta: Int) async {
        guard let current = playback.currentChannel,
              playback.currentMediaType == .live,
              !liveChannels.isEmpty,
              let idx = liveChannels.firstIndex(where: { $0.id == current.id }) else { return }
        let nextIdx = (idx + delta + liveChannels.count) % liveChannels.count
        await playChannel(liveChannels[nextIdx], mediaType: .live)
    }

    // MARK: - Favorites & Progress

    func isFavorite(_ channelId: String) -> Bool {
        favoriteIDs.contains(channelId)
    }

    func toggleFavorite(_ channel: StalkerChannel, mediaType: MediaType) {
        guard let modelContext, let profileId = activeProfile?.id else { return }
        let existing = favorites.first { $0.channelID == channel.id }
        tellTrakt(bookmarked: existing == nil, channel, mediaType: mediaType)
        if let existing {
            modelContext.delete(existing)
        } else {
            let payload = try? JSONEncoder().encode(channel)
            let fav = FavoriteItem(
                profileID: profileId,
                channelID: channel.id,
                mediaType: mediaType,
                title: channel.name,
                logoURL: channel.logo,
                channelPayloadJSON: payload
            )
            modelContext.insert(fav)
        }
        try? modelContext.save()
        reloadSavedCollections()
    }

    /// Forgets one "continue watching" entry; the title itself and its history stay.
    func remove(_ progress: WatchProgress) {
        modelContext?.delete(progress)
        try? modelContext?.save()
        reloadSavedCollections()
    }

    func remove(_ item: HistoryItem) {
        modelContext?.delete(item)
        try? modelContext?.save()
        reloadSavedCollections()
    }

    func clearHistory() {
        history.forEach { modelContext?.delete($0) }
        try? modelContext?.save()
        reloadSavedCollections()
    }

    func recordHistory(channel: StalkerChannel, mediaType: MediaType) {
        guard let modelContext,
              let profileId = activeProfile?.id,
              let payload = try? JSONEncoder().encode(channel) else { return }

        for item in history where item.channelID == channel.id {
            modelContext.delete(item)
        }
        // Keep history bounded; it was growing without limit in the store.
        for stale in history.filter({ $0.channelID != channel.id }).dropFirst(WatchProgressRules.maxStoredItems - 1) {
            modelContext.delete(stale)
        }
        modelContext.insert(
            HistoryItem(
                profileID: profileId,
                channelID: channel.id,
                mediaType: mediaType,
                channelPayloadJSON: payload
            )
        )
        try? modelContext.save()
        reloadSavedCollections()
    }

    func saveWatchProgress(channel: StalkerChannel, currentTime: Double, duration: Double) {
        guard let modelContext, let profileId = activeProfile?.id else { return }
        let action = WatchProgressRules.evaluate(currentTime: currentTime, duration: duration)
        if action != .ignore, playback.currentMediaType == .series, let episode = playback.activeEpisode,
           let mark = mark(seriesID: channel.id, episode: episode) {
            mark.position = currentTime
            mark.duration = duration
            // Past 90% only the credits are left.
            mark.watched = mark.watched || currentTime >= duration * 0.9
            mark.updatedAt = Date()
        }

        switch action {
        case .ignore:
            return
        case .removeCompleted:
            if playback.currentMediaType == .series, let finished = playback.activeEpisode {
                Task { await advance(channel, past: finished) }
            } else if let idx = watchProgress.firstIndex(where: { $0.mediaID == channel.id }) {
                modelContext.delete(watchProgress[idx])
                watchProgress.remove(at: idx)
                try? modelContext.save()
            }
        case .save(let pct):
            if let existing = watchProgress.first(where: { $0.mediaID == channel.id }) {
                // Mutating the model in place updates only the views showing this title.
                // No refetch: re-querying three collections here redrew every shelf.
                existing.currentTime = currentTime
                existing.duration = duration
                existing.percentage = pct
                existing.lastWatchedAt = Date()
                remember(channel, on: existing)
                try? modelContext.save()
            } else {
                let item = WatchProgress(
                    mediaID: channel.id,
                    profileID: profileId,
                    title: channel.name,
                    coverURL: channel.logo,
                    currentTime: currentTime,
                    duration: duration,
                    percentage: pct,
                    mediaType: playback.currentMediaType == .series ? .series : .vod
                )
                remember(channel, on: item)
                if playback.currentMediaType == .series {
                    let title = MediaNormalization.parseTitle(channel.name).cleanTitle
                    let others = watchProgress.filter {
                        $0.mediaTypeRaw == item.mediaTypeRaw && MediaNormalization.parseTitle($0.title).cleanTitle == title
                    }
                    others.forEach(modelContext.delete)
                    watchProgress.removeAll { old in others.contains { $0 === old } }
                }
                modelContext.insert(item)
                watchProgress.insert(item, at: 0)
                try? modelContext.save()
            }
        }
    }

    // MARK: - Movie versions

    private static let brokenKey = "stbx_broken_files"

    var brokenFiles: Set<String> = Set(UserDefaults.standard.stringArray(forKey: "stbx_broken_files") ?? [])

    private func markBroken(_ cmd: String) {
        brokenFiles.insert(cmd)
        UserDefaults.standard.set(Array(brokenFiles), forKey: Self.brokenKey)
    }

    /// Every upload of this title: what's already loaded plus a title search.
    func uploads(of media: UnifiedMediaItem) async -> [StalkerChannel] {
        guard !isDemoActive, let config = currentConfig() else { return [] }
        let found = (try? await StalkerClient.shared.movieUploads(config: config, title: media.canonicalTitle)) ?? []
        let matches = found.filter { channel in
            let parsed = MediaNormalization.parseTitle(channel.name)
            return channel.isSeries == media.isSeries
                && parsed.cleanTitle.caseInsensitiveCompare(media.canonicalTitle) == .orderedSame
                && (media.year == nil || (channel.year?.nilIfBlank ?? parsed.year).map { $0 == media.year } ?? true)
        }
        var seen = Set<String>()
        return Array((media.editions.map(\.channel) + matches).filter { seen.insert($0.id).inserted }.prefix(24))
    }

    /// Every file of every upload of this movie.
    func versions(of media: UnifiedMediaItem) async -> [MovieVersion] {
        guard !isDemoActive, let config = currentConfig() else { return [] }
        var versions: [MovieVersion] = []
        for upload in await uploads(of: media) {
            versions += (try? await StalkerClient.shared.movieVersions(config: config, upload: upload)) ?? []
        }
        return versions
    }

    // MARK: - Episodes

    func episodeMark(seriesID: String, episode: StalkerSeriesEpisode) -> EpisodeMark? {
        guard let profileID = activeProfile?.id else { return nil }
        return episodeMarks[EpisodeMark.key(
            profileID: profileID, seriesID: seriesID, season: episode.seasonNumber, episode: episode.episodeNumber
        )]
    }

    /// Finds or creates the record for an episode.
    private func mark(seriesID: String, episode: StalkerSeriesEpisode) -> EpisodeMark? {
        if let existing = episodeMark(seriesID: seriesID, episode: episode) { return existing }
        guard let modelContext, let profileID = activeProfile?.id else { return nil }
        let new = EpisodeMark(
            profileID: profileID, seriesID: seriesID, season: episode.seasonNumber, episode: episode.episodeNumber
        )
        modelContext.insert(new)
        episodeMarks[new.key] = new
        return new
    }

    func setWatched(_ watched: Bool, seriesID: String, episodes: [StalkerSeriesEpisode], tellingTrakt: Bool = true) {
        if tellingTrakt { tellTrakt(watched: watched, seriesID: seriesID, episodes: episodes) }
        for episode in episodes {
            guard let mark = mark(seriesID: seriesID, episode: episode) else { continue }
            mark.watched = watched
            mark.position = 0
            mark.updatedAt = Date()
        }
        try? modelContext?.save()
    }

    /// Continue Watching moves on to the next episode when one is finished.
    private func advance(_ channel: StalkerChannel, past finished: StalkerSeriesEpisode) async {
        guard let modelContext, let seasons = try? await fetchSeriesDetails(for: channel.id) else { return }
        let all = seasons.flatMap(\.episodes)
        guard let progress = watchProgress.first(where: { $0.mediaID == channel.id }),
              let at = all.firstIndex(where: { $0.id == finished.id }) else { return }
        if at + 1 < all.count {
            let next = all[at + 1]
            progress.episodePayloadJSON = try? JSONEncoder().encode(next)
            progress.seasonNumber = next.seasonNumber
            progress.episodeNumber = next.episodeNumber
            progress.currentTime = 0
            progress.percentage = 0
        } else {
            modelContext.delete(progress)
            watchProgress.removeAll { $0.mediaID == channel.id }
        }
        try? modelContext.save()
    }

    private func remember(_ channel: StalkerChannel, on progress: WatchProgress) {
        let encoder = JSONEncoder()
        progress.channelPayloadJSON = try? encoder.encode(channel)
        progress.episodePayloadJSON = playback.activeEpisode.flatMap { try? encoder.encode($0) }
        progress.seasonNumber = playback.activeEpisode?.seasonNumber
        progress.episodeNumber = playback.activeEpisode?.episodeNumber
        progress.mediaTypeRaw = playback.currentMediaType.rawValue
    }

    /// Continue Watching: rebuilds what was playing from what was saved with the progress.
    func resume(_ progress: WatchProgress) async {
        let decoder = JSONDecoder()
        let payload = progress.channelPayloadJSON
            ?? history.first { $0.channelID == progress.mediaID }?.channelPayloadJSON
        guard let channel = payload.flatMap({ try? decoder.decode(StalkerChannel.self, from: $0) })
                ?? library.byID[progress.mediaID] else {
            statusBannerError = "Couldn't find this title. Play it once from Search and Resume will work again."
            return
        }
        guard MediaType(rawValue: progress.mediaTypeRaw) == .series else {
            await playChannel(channel, mediaType: .vod, resumeSeconds: progress.currentTime)
            return
        }
        var episode = progress.episodePayloadJSON.flatMap { try? decoder.decode(StalkerSeriesEpisode.self, from: $0) }
        if episode == nil {
            // Progress saved before episodes were recorded: start the first episode.
            episode = try? await fetchSeriesDetails(for: channel.id).first?.episodes.first
        }
        guard let episode else {
            statusBannerError = "Couldn't load this series' episodes. Try again."
            return
        }
        let resumeAt = progress.episodePayloadJSON == nil ? nil : progress.currentTime
        await playChannel(channel, mediaType: .series, resumeSeconds: resumeAt, episode: episode)
    }

    func progressFor(mediaId: String) -> WatchProgress? {
        watchProgress.first { $0.mediaID == mediaId }
    }

    func clearCacheAndReconnect() async {
        sessionConflictMessage = nil
        await StalkerClient.shared.clearCache()
        if let activeProfile {
            await switchProfile(activeProfile)
        }
    }

    private func handleStalkerError(_ error: StalkerError) {
        if case .sessionConflict(let msg) = error {
            sessionConflictMessage = msg
        } else {
            statusBannerError = error.localizedDescription
        }
    }
}
