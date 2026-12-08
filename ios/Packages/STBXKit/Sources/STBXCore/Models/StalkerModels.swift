import Foundation

public enum MediaType: String, Codable, Sendable, CaseIterable {
    case live
    case vod
    case series
}

public enum StalkerError: LocalizedError, Sendable, Equatable {
    case sessionConflict(String)
    case invalidPortalURL(String)
    case networkError(String)
    case decodingError(String)
    case notFound(String)

    public var errorDescription: String? {
        switch self {
        case .sessionConflict(let msg):
            return msg
        case .invalidPortalURL(let msg):
            return msg
        case .networkError(let msg):
            return msg
        case .decodingError(let msg):
            return msg
        case .notFound(let msg):
            return msg
        }
    }
}

public struct StalkerGenre: Identifiable, Codable, Hashable, Sendable {
    public let id: String
    public let title: String
    public let alias: String?

    public init(id: String, title: String, alias: String? = nil) {
        self.id = id
        self.title = title
        self.alias = alias
    }
}

public struct StalkerEPGProgram: Identifiable, Codable, Hashable, Sendable {
    public let id: String
    public let chId: String
    public let name: String
    public let descr: String?
    public let startTimestamp: TimeInterval
    public let stopTimestamp: TimeInterval
    public let category: String?

    public init(
        id: String,
        chId: String,
        name: String,
        descr: String? = nil,
        startTimestamp: TimeInterval,
        stopTimestamp: TimeInterval,
        category: String? = nil
    ) {
        self.id = id
        self.chId = chId
        self.name = name
        self.descr = descr
        self.startTimestamp = startTimestamp
        self.stopTimestamp = stopTimestamp
        self.category = category
    }

    public var progress: Double {
        let now = Date().timeIntervalSince1970
        let total = stopTimestamp - startTimestamp
        guard total > 0 else { return 0 }
        return min(max((now - startTimestamp) / total, 0), 1)
    }

    public var isLiveNow: Bool {
        let now = Date().timeIntervalSince1970
        return now >= startTimestamp && now <= stopTimestamp
    }

    public var remainingMinutes: Int {
        let now = Date().timeIntervalSince1970
        return max(0, Int(ceil((stopTimestamp - now) / 60)))
    }
}

public struct StalkerChannel: Identifiable, Codable, Hashable, Sendable {
    public let id: String
    public let name: String
    public let number: String?
    public let logo: String?
    public fileprivate(set) var cmd: String
    public let tvGenreId: String?
    public let hd: Bool
    public let curPlaying: String?
    public let epg: [StalkerEPGProgram]
    public let isSeries: Bool
    public let year: String?
    public let description: String?
    public let ratingImdb: String?
    public let genresStr: String?

    public init(
        id: String,
        name: String,
        number: String? = nil,
        logo: String? = nil,
        cmd: String,
        tvGenreId: String? = nil,
        hd: Bool = false,
        curPlaying: String? = nil,
        epg: [StalkerEPGProgram] = [],
        isSeries: Bool = false,
        year: String? = nil,
        description: String? = nil,
        ratingImdb: String? = nil,
        genresStr: String? = nil
    ) {
        self.id = id
        self.name = name
        self.number = number
        self.logo = logo
        self.cmd = cmd
        self.tvGenreId = tvGenreId
        self.hd = hd
        self.curPlaying = curPlaying
        self.epg = epg
        self.isSeries = isSeries
        self.year = year
        self.description = description
        self.ratingImdb = ratingImdb
        self.genresStr = genresStr
    }
}

/// One playable file of a movie: a portal often holds several uploads of the same title.
public struct MovieVersion: Identifiable, Hashable, Sendable {
    /// The portal's file id.
    public let id: String
    /// The upload it belongs to, with `cmd` pointing at this exact file.
    public let channel: StalkerChannel
    public let language: String
    public let quality: String

    public var label: String { "\(language) · \(quality)" }

    /// `name` is the portal's file title, e.g. "English / Ultra high quality (4K)".
    public init(fileID: String, name: String, upload: StalkerChannel) {
        id = fileID
        var channel = upload
        channel.cmd = "/media/file_\(fileID).mpg"
        self.channel = channel
        let parts = name.split(separator: "/", maxSplits: 1).map { $0.trimmingCharacters(in: .whitespaces) }
        language = parts.count == 2 ? parts[0] : "Original"
        let detail = parts.last ?? name
        if let open = detail.lastIndex(of: "("), let close = detail.lastIndex(of: ")"), open < close {
            let inside = String(detail[detail.index(after: open) ..< close])
            quality = Int(inside) != nil ? inside + "p" : inside
        } else {
            quality = detail
        }
    }
}

public struct StalkerSeriesEpisode: Identifiable, Codable, Hashable, Sendable {
    public let id: String
    public let episodeNumber: Int
    public let seasonNumber: Int
    public let name: String
    public let cmd: String
    public let thumbnail: String?
    public let durationSeconds: Int?
    public let ratingImdb: Double?
    /// The portal's season container id. Needed to look up the episode's playable file.
    public let seasonId: String?

    public init(
        id: String,
        episodeNumber: Int,
        seasonNumber: Int,
        name: String,
        cmd: String,
        thumbnail: String? = nil,
        durationSeconds: Int? = nil,
        ratingImdb: Double? = nil,
        seasonId: String? = nil
    ) {
        self.id = id
        self.episodeNumber = episodeNumber
        self.seasonNumber = seasonNumber
        self.name = name
        self.cmd = cmd
        self.thumbnail = thumbnail
        self.durationSeconds = durationSeconds
        self.ratingImdb = ratingImdb
        self.seasonId = seasonId
    }
}

public struct StalkerSeriesSeason: Identifiable, Codable, Hashable, Sendable {
    public let id: String
    public let seasonNumber: Int
    public let name: String
    public let episodes: [StalkerSeriesEpisode]

    public init(
        id: String,
        seasonNumber: Int,
        name: String,
        episodes: [StalkerSeriesEpisode]
    ) {
        self.id = id
        self.seasonNumber = seasonNumber
        self.name = name
        self.episodes = episodes
    }
}

public struct ConnectionDiagnostic: Codable, Sendable {
    public let success: Bool
    public let latencyMs: Int
    public let endpoint: String?
    public let channelCount: Int
    public let tariffName: String?
    public let expiryDate: String?
    public let error: String?

    public init(
        success: Bool,
        latencyMs: Int,
        endpoint: String? = nil,
        channelCount: Int = 0,
        tariffName: String? = nil,
        expiryDate: String? = nil,
        error: String? = nil
    ) {
        self.success = success
        self.latencyMs = latencyMs
        self.endpoint = endpoint
        self.channelCount = channelCount
        self.tariffName = tariffName
        self.expiryDate = expiryDate
        self.error = error
    }
}

public struct MediaRatings: Codable, Hashable, Sendable {
    public let imdb: String

    public init(imdb: String) {
        self.imdb = imdb
    }
}

/// The languages offered for online subtitles. `code` is what the service takes.
public struct SubtitleLanguage: Identifiable, Hashable, Sendable {
    public let code: String
    public let name: String
    let short: String
    public var id: String { code }

    public static let all = [
        ("eng", "English", "en"), ("spa", "Spanish", "es"), ("fre", "French", "fr"), ("ger", "German", "de"),
        ("ita", "Italian", "it"), ("por", "Portuguese", "pt"), ("hin", "Hindi", "hi"), ("tam", "Tamil", "ta"),
        ("tel", "Telugu", "te"), ("mal", "Malayalam", "ml"), ("ara", "Arabic", "ar"), ("jpn", "Japanese", "ja"),
        ("kor", "Korean", "ko")
    ].map { SubtitleLanguage(code: $0.0, name: $0.1, short: $0.2) }

    public static func named(_ code: String) -> String { all.first { $0.code == code }?.name ?? code }

    /// Whether a track tagged `locale` ("en-US", "eng") is in this language.
    public static func matches(_ code: String, locale: Locale?) -> Bool {
        guard let tag = locale?.language.languageCode?.identifier else { return false }
        return all.contains { $0.code == code && ($0.short == tag || $0.code == tag) }
    }
}

public struct SubtitleResult: Identifiable, Codable, Hashable, Sendable {
    public let id: String
    public let fileName: String
    public let languageName: String
    public let languageCode: String
    public let downloadURL: String
    public let downloadCount: Int

    public init(
        id: String,
        fileName: String,
        languageName: String,
        languageCode: String,
        downloadURL: String,
        downloadCount: Int = 0
    ) {
        self.id = id
        self.fileName = fileName
        self.languageName = languageName
        self.languageCode = languageCode
        self.downloadURL = downloadURL
        self.downloadCount = downloadCount
    }
}

public struct SubtitleCue: Identifiable, Codable, Hashable, Sendable {
    public let id: UUID
    public let start: TimeInterval
    public let end: TimeInterval
    public let text: String

    public init(id: UUID = UUID(), start: TimeInterval, end: TimeInterval, text: String) {
        self.id = id
        self.start = start
        self.end = end
        self.text = text
    }
}

public struct SubtitleStyle: Codable, Hashable, Sendable {
    public enum ColorPreset: String, Codable, CaseIterable, Sendable {
        case white, yellow, cyan, green
    }

    public enum SizePreset: String, Codable, CaseIterable, Sendable {
        case sm, md, lg, xl
    }

    public enum PositionPreset: String, Codable, CaseIterable, Sendable {
        case bottom, raised, top
    }

    public enum BackgroundPreset: String, Codable, CaseIterable, Sendable {
        case none, pill, box
    }

    public var color: ColorPreset
    public var size: SizePreset
    public var position: PositionPreset
    public var background: BackgroundPreset
    public var syncOffsetSec: Double

    public init(
        color: ColorPreset = .white,
        size: SizePreset = .md,
        position: PositionPreset = .bottom,
        background: BackgroundPreset = .pill,
        syncOffsetSec: Double = 0
    ) {
        self.color = color
        self.size = size
        self.position = position
        self.background = background
        self.syncOffsetSec = syncOffsetSec
    }
}
