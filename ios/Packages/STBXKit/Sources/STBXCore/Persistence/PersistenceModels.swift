import Foundation
import SwiftData

@Model
public final class PortalProfile {
    @Attribute(.unique) public var id: String
    public var name: String
    public var portalURL: String
    public var stbType: String
    public var hwVersion: String
    public var sendHWInfo: Bool
    /// Off unless the viewer turns it on for a provider with a self-signed certificate.
    public var trustsInvalidCertificate: Bool = false
    public var isDemo: Bool
    public var isActive: Bool
    public var createdAt: Date

    public init(
        id: String = UUID().uuidString,
        name: String,
        portalURL: String,
        stbType: String = "MAG250",
        hwVersion: String = "1.7-BD-00",
        sendHWInfo: Bool = false,
        trustsInvalidCertificate: Bool = false,
        isDemo: Bool = false,
        isActive: Bool = false,
        createdAt: Date = Date()
    ) {
        self.id = id
        self.name = name
        self.portalURL = portalURL
        self.stbType = stbType
        self.hwVersion = hwVersion
        self.sendHWInfo = sendHWInfo
        self.trustsInvalidCertificate = trustsInvalidCertificate
        self.isDemo = isDemo
        self.isActive = isActive
        self.createdAt = createdAt
    }

    public static func makeDemoProfile() -> PortalProfile {
        PortalProfile(
            id: DemoCatalog.defaultDemoProfileId,
            name: "STBX Cloud Showcase",
            portalURL: DemoCatalog.defaultDemoPortalURL,
            isDemo: true,
            isActive: true
        )
    }
}

@Model
public final class FavoriteItem {
    #Index<FavoriteItem>([\.profileID, \.channelID])

    public var profileID: String
    public var channelID: String
    public var mediaTypeRaw: String
    public var title: String
    public var logoURL: String?
    public var channelPayloadJSON: Data?
    public var createdAt: Date

    public init(
        profileID: String,
        channelID: String,
        mediaType: MediaType,
        title: String,
        logoURL: String? = nil,
        channelPayloadJSON: Data? = nil,
        createdAt: Date = Date()
    ) {
        self.profileID = profileID
        self.channelID = channelID
        self.mediaTypeRaw = mediaType.rawValue
        self.title = title
        self.logoURL = logoURL
        self.channelPayloadJSON = channelPayloadJSON
        self.createdAt = createdAt
    }
}

@Model
public final class HistoryItem {
    #Index<HistoryItem>([\.profileID, \.channelID])

    public var profileID: String
    public var channelID: String
    public var mediaTypeRaw: String
    public var watchedAt: Date
    public var channelPayloadJSON: Data

    public init(
        profileID: String,
        channelID: String,
        mediaType: MediaType,
        watchedAt: Date = Date(),
        channelPayloadJSON: Data
    ) {
        self.profileID = profileID
        self.channelID = channelID
        self.mediaTypeRaw = mediaType.rawValue
        self.watchedAt = watchedAt
        self.channelPayloadJSON = channelPayloadJSON
    }
}

@Model
public final class WatchProgress {
    @Attribute(.unique) public var mediaID: String
    public var profileID: String
    public var title: String
    public var coverURL: String?
    public var currentTime: Double
    public var duration: Double
    public var percentage: Double
    public var lastWatchedAt: Date
    public var mediaTypeRaw: String
    public var seasonNumber: Int?
    public var episodeNumber: Int?
    /// The title itself and, for series, the episode: enough to resume without the catalog.
    public var channelPayloadJSON: Data?
    public var episodePayloadJSON: Data?

    public init(
        mediaID: String,
        profileID: String,
        title: String,
        coverURL: String? = nil,
        currentTime: Double,
        duration: Double,
        percentage: Double,
        lastWatchedAt: Date = Date(),
        mediaType: MediaType = .vod,
        seasonNumber: Int? = nil,
        episodeNumber: Int? = nil
    ) {
        self.mediaID = mediaID
        self.profileID = profileID
        self.title = title
        self.coverURL = coverURL
        self.currentTime = currentTime
        self.duration = duration
        self.percentage = percentage
        self.lastWatchedAt = lastWatchedAt
        self.mediaTypeRaw = mediaType.rawValue
        self.seasonNumber = seasonNumber
        self.episodeNumber = episodeNumber
    }
}

/// What the viewer has seen of one episode. Keyed by season and number, so it survives the
/// portal re-uploading the file.
@Model
public final class EpisodeMark {
    @Attribute(.unique) public var key: String
    public var profileID: String
    public var seriesID: String
    public var season: Int
    public var episode: Int
    public var position: Double
    public var duration: Double
    public var watched: Bool
    public var updatedAt: Date

    public init(profileID: String, seriesID: String, season: Int, episode: Int) {
        self.key = Self.key(profileID: profileID, seriesID: seriesID, season: season, episode: episode)
        self.profileID = profileID
        self.seriesID = seriesID
        self.season = season
        self.episode = episode
        self.position = 0
        self.duration = 0
        self.watched = false
        self.updatedAt = Date()
    }

    public static func key(profileID: String, seriesID: String, season: Int, episode: Int) -> String {
        "\(profileID)|\(seriesID)|\(season)|\(episode)"
    }

    public var fraction: Double { duration > 0 ? min(1, position / duration) : 0 }
}

/// Which episode a viewer should get next.
public enum UpNext {
    /// The episode last touched, if unfinished; otherwise the one after it; the first when
    /// nothing has been seen. `seen` maps an episode's index in `count` to its state.
    public static func index(count: Int, seen: [Int: (watched: Bool, updatedAt: Date)]) -> Int? {
        guard count > 0 else { return nil }
        guard let last = seen.max(by: { ($0.value.updatedAt, $0.key) < ($1.value.updatedAt, $1.key) }) else { return 0 }
        if !last.value.watched { return last.key }
        // Skip anything already watched after it.
        return ((last.key + 1)..<max(last.key + 1, count)).first { seen[$0]?.watched != true } ?? 0
    }
}

public enum WatchProgressRules {
    public static let minimumSecondsToRecord: Double = 15
    public static let completionThresholdPercent: Double = 95
    public static let maxStoredItems: Int = 50

    public enum Action: Sendable, Equatable {
        case ignore
        case save(percentage: Double)
        case removeCompleted
    }

    public static func evaluate(currentTime: Double, duration: Double) -> Action {
        guard duration > 0, currentTime.isFinite, duration.isFinite else { return .ignore }
        if currentTime < minimumSecondsToRecord {
            return .ignore
        }
        let pct = min(100, max(0, (currentTime / duration) * 100))
        if pct >= completionThresholdPercent {
            return .removeCompleted
        }
        return .save(percentage: pct)
    }
}
