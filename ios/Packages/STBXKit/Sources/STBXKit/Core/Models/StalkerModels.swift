import Foundation

enum MediaType: String, Codable, Sendable, CaseIterable {
    case live
    case vod
    case series
}

enum StalkerError: LocalizedError, Sendable, Equatable {
    case sessionConflict(String)
    case invalidPortalURL(String)
    case networkError(String)
    case decodingError(String)
    case notFound(String)

    var errorDescription: String? {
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

struct StalkerGenre: Identifiable, Codable, Hashable, Sendable {
    let id: String
    let title: String
    let alias: String?

    init(id: String, title: String, alias: String? = nil) {
        self.id = id
        self.title = title
        self.alias = alias
    }
}

struct StalkerEPGProgram: Identifiable, Codable, Hashable, Sendable {
    let id: String
    let chId: String
    let name: String
    var descr: String? = nil
    let startTimestamp: TimeInterval
    let stopTimestamp: TimeInterval
    var category: String? = nil

    var progress: Double {
        let now = Date().timeIntervalSince1970
        let total = stopTimestamp - startTimestamp
        guard total > 0 else { return 0 }
        return min(max((now - startTimestamp) / total, 0), 1)
    }

    var isLiveNow: Bool {
        let now = Date().timeIntervalSince1970
        return now >= startTimestamp && now <= stopTimestamp
    }

    var remainingMinutes: Int {
        let now = Date().timeIntervalSince1970
        return max(0, Int(ceil((stopTimestamp - now) / 60)))
    }
}

struct StalkerChannel: Identifiable, Codable, Hashable, Sendable {
    let id: String
    let name: String
    var number: String? = nil
    var logo: String? = nil
    fileprivate(set) var cmd: String
    var tvGenreId: String? = nil
    var hd: Bool = false
    var curPlaying: String? = nil
    var epg: [StalkerEPGProgram] = []
    var isSeries: Bool = false
    var year: String? = nil
    var description: String? = nil
    var ratingImdb: String? = nil
    var genresStr: String? = nil
}

/// One playable file of a movie: a portal often holds several uploads of the same title.
struct MovieVersion: Identifiable, Hashable, Sendable {
    /// The portal's file id.
    let id: String
    /// The upload it belongs to, with `cmd` pointing at this exact file.
    let channel: StalkerChannel
    let language: String
    let quality: String

    var label: String { "\(language) · \(quality)" }

    /// `name` is the portal's file title, e.g. "English / Ultra high quality (4K)".
    init(fileID: String, name: String, upload: StalkerChannel) {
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

struct StalkerSeriesEpisode: Identifiable, Codable, Hashable, Sendable {
    let id: String
    let episodeNumber: Int
    let seasonNumber: Int
    let name: String
    let cmd: String
    var thumbnail: String? = nil
    var durationSeconds: Int? = nil
    var ratingImdb: Double? = nil
    /// The portal's season container id. Needed to look up the episode's playable file.
    var seasonId: String? = nil
}

struct StalkerSeriesSeason: Identifiable, Codable, Hashable, Sendable {
    let id: String
    let seasonNumber: Int
    let name: String
    let episodes: [StalkerSeriesEpisode]
}

struct ConnectionDiagnostic: Codable, Sendable {
    let success: Bool
    let latencyMs: Int
    var endpoint: String? = nil
    var channelCount: Int = 0
    var tariffName: String? = nil
    var expiryDate: String? = nil
    var error: String? = nil
}

struct MediaRatings: Codable, Hashable, Sendable {
    let imdb: String
}

/// The languages offered for online subtitles. `code` is what the service takes.
struct SubtitleLanguage: Identifiable, Hashable, Sendable {
    let code: String
    let name: String
    let short: String
    var id: String { code }

    static let all = [
        ("eng", "English", "en"), ("spa", "Spanish", "es"), ("fre", "French", "fr"), ("ger", "German", "de"),
        ("ita", "Italian", "it"), ("por", "Portuguese", "pt"), ("hin", "Hindi", "hi"), ("tam", "Tamil", "ta"),
        ("tel", "Telugu", "te"), ("mal", "Malayalam", "ml"), ("ara", "Arabic", "ar"), ("jpn", "Japanese", "ja"),
        ("kor", "Korean", "ko")
    ].map { SubtitleLanguage(code: $0.0, name: $0.1, short: $0.2) }

    /// The same language as OpenSubtitles.com spells it.
    static func apiCode(_ code: String) -> String {
        code == "por" ? "pt-br,pt-pt" : all.first { $0.code == code }?.short ?? code
    }

    static func named(_ code: String) -> String { all.first { $0.code == code }?.name ?? code }

    /// Whether a track tagged `locale` ("en-US", "eng") is in this language.
    static func matches(_ code: String, locale: Locale?) -> Bool {
        guard let tag = locale?.language.languageCode?.identifier else { return false }
        return all.contains { $0.code == code && ($0.short == tag || $0.code == tag) }
    }
}

struct SubtitleResult: Identifiable, Hashable, Sendable {
    /// The service's file id.
    let id: Int
    let fileName: String
    let languageCode: String
}

struct SubtitleCue: Identifiable, Codable, Hashable, Sendable {
    let id: UUID
    let start: TimeInterval
    let end: TimeInterval
    let text: String

    init(id: UUID = UUID(), start: TimeInterval, end: TimeInterval, text: String) {
        self.id = id
        self.start = start
        self.end = end
        self.text = text
    }
}

struct SubtitleStyle: Codable, Hashable, Sendable {
    enum ColorPreset: String, Codable, CaseIterable, Sendable {
        case white, yellow, cyan, green
    }

    enum SizePreset: String, Codable, CaseIterable, Sendable {
        case sm, md, lg, xl
    }

    enum PositionPreset: String, Codable, CaseIterable, Sendable {
        case bottom, raised, top
    }

    enum BackgroundPreset: String, Codable, CaseIterable, Sendable {
        case none, pill, box
    }

    var color: ColorPreset = .white
    var size: SizePreset = .md
    var position: PositionPreset = .bottom
    var background: BackgroundPreset = .pill
    var syncOffsetSec: Double = 0
}
