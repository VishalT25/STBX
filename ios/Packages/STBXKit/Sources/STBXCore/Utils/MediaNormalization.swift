import Foundation

public struct LanguageInfo: Identifiable, Hashable, Sendable {
    public var id: String { code }
    public let code: String
    public let name: String
    public let flag: String

    public init(code: String, name: String, flag: String) {
        self.code = code
        self.name = name
        self.flag = flag
    }
}

public struct MediaEdition: Identifiable, Hashable, Sendable {
    public var id: String { channel.id }
    public let channel: StalkerChannel
    public let language: LanguageInfo
    public let quality: String?
    public let rawTitle: String
}

public struct UnifiedMediaItem: Identifiable, Hashable, Sendable {
    public var id: String { canonicalId }
    public let canonicalId: String
    public let canonicalTitle: String
    public let year: String?
    public let logo: String?
    public let description: String?
    public let hd: Bool
    public let rating: String?
    public let isSeries: Bool
    public let genres: String?
    public let editions: [MediaEdition]
    public let languages: [LanguageInfo]
    public let primaryEdition: StalkerChannel
}

public enum MediaNormalization {
    public static let knownLanguages: [LanguageInfo] = [
        LanguageInfo(code: "all", name: "All Languages", flag: "🌐"),
        LanguageInfo(code: "en", name: "English", flag: "🇬🇧"),
        LanguageInfo(code: "es", name: "Spanish", flag: "🇪🇸"),
        LanguageInfo(code: "fr", name: "French", flag: "🇫🇷"),
        LanguageInfo(code: "de", name: "German", flag: "🇩🇪"),
        LanguageInfo(code: "it", name: "Italian", flag: "🇮🇹"),
        LanguageInfo(code: "pt", name: "Portuguese", flag: "🇵🇹"),
        LanguageInfo(code: "hi", name: "Hindi", flag: "🇮🇳"),
        LanguageInfo(code: "ta", name: "Tamil", flag: "🇮🇳"),
        LanguageInfo(code: "te", name: "Telugu", flag: "🇮🇳"),
        LanguageInfo(code: "ml", name: "Malayalam", flag: "🇮🇳"),
        LanguageInfo(code: "pa", name: "Punjabi", flag: "🇮🇳"),
        LanguageInfo(code: "ar", name: "Arabic", flag: "🇸🇦"),
        LanguageInfo(code: "ja", name: "Japanese", flag: "🇯🇵"),
        LanguageInfo(code: "ko", name: "Korean", flag: "🇰🇷")
    ]

    private static let languageMatchers: [(pattern: CompiledPattern, info: LanguageInfo)] = [
        (CompiledPattern(#"\b(tamil|tam)\b|\[(ta|tam)\]"#, caseInsensitive: true), LanguageInfo(code: "ta", name: "Tamil", flag: "🇮🇳")),
        (CompiledPattern(#"\b(telugu|tel)\b|\[(te|tel)\]"#, caseInsensitive: true), LanguageInfo(code: "te", name: "Telugu", flag: "🇮🇳")),
        (CompiledPattern(#"\b(malayalam|mal)\b|\[(ml|mal)\]"#, caseInsensitive: true), LanguageInfo(code: "ml", name: "Malayalam", flag: "🇮🇳")),
        (CompiledPattern(#"\b(hindi|hin|bollywood)\b|\[(hi|hin)\]"#, caseInsensitive: true), LanguageInfo(code: "hi", name: "Hindi", flag: "🇮🇳")),
        (CompiledPattern(#"\b(punjabi|pun)\b|\[(pa|pun)\]"#, caseInsensitive: true), LanguageInfo(code: "pa", name: "Punjabi", flag: "🇮🇳")),
        (CompiledPattern(#"\b(spanish|español|castellano|latino|esp)\b|\[(es|esp|lat|spa)\]"#, caseInsensitive: true), LanguageInfo(code: "es", name: "Spanish", flag: "🇪🇸")),
        (CompiledPattern(#"\b(english|eng)\b|\[(en|eng|us|uk)\]"#, caseInsensitive: true), LanguageInfo(code: "en", name: "English", flag: "🇬🇧")),
        (CompiledPattern(#"\b(french|français|fra)\b|\[(fr|fra)\]"#, caseInsensitive: true), LanguageInfo(code: "fr", name: "French", flag: "🇫🇷")),
        (CompiledPattern(#"\b(german|deutsch|ger)\b|\[(de|ger)\]"#, caseInsensitive: true), LanguageInfo(code: "de", name: "German", flag: "🇩🇪")),
        (CompiledPattern(#"\b(italian|italiano|ita)\b|\[(it|ita)\]"#, caseInsensitive: true), LanguageInfo(code: "it", name: "Italian", flag: "🇮🇹")),
        (CompiledPattern(#"\b(portuguese|português|por)\b|\[(pt|br|por)\]"#, caseInsensitive: true), LanguageInfo(code: "pt", name: "Portuguese", flag: "🇵🇹")),
        (CompiledPattern(#"\b(arabic|ara)\b|\[(ar|ara)\]"#, caseInsensitive: true), LanguageInfo(code: "ar", name: "Arabic", flag: "🇸🇦")),
        (CompiledPattern(#"\b(japanese|jpn)\b|\[(ja|jpn)\]"#, caseInsensitive: true), LanguageInfo(code: "ja", name: "Japanese", flag: "🇯🇵")),
        (CompiledPattern(#"\b(korean|kor)\b|\[(ko|kor)\]"#, caseInsensitive: true), LanguageInfo(code: "ko", name: "Korean", flag: "🇰🇷"))
    ]

    public static func isVodChannel(_ channel: StalkerChannel) -> Bool {
        if channel.isSeries { return true }
        if leadingTime.matches(channel.name) {
            return false
        }
        let genre = (channel.tvGenreId ?? "").lowercased()
        if genre.hasPrefix("vod") || genre == "movies" || genre == "series" || genre == "cinema" {
            return true
        }
        let cmd = channel.cmd.lowercased()
        if cmd.contains("/media/") || cmd.contains(".mpg") || cmd.contains(".mp4") || cmd.contains(".mkv") {
            return true
        }
        if let year = channel.year?.trimmingCharacters(in: .whitespacesAndNewlines), !year.isEmpty {
            return true
        }
        return false
    }

    private static let leadingTime = CompiledPattern(#"^\d{1,2}:\d{2}\s*\|"#)
    private static let uhd = CompiledPattern(#"\b(4K|UHD|2160p)\b"#, caseInsensitive: true)
    private static let fhd = CompiledPattern(#"\b(1080p|FHD)\b"#, caseInsensitive: true)
    private static let hdq = CompiledPattern(#"\b(HD|720p)\b"#, caseInsensitive: true)
    private static let yearPattern = CompiledPattern(#"\b(19\d{2}|20\d{2})\b"#)
    private static let bracketed = CompiledPattern(#"\[[^\]]*\]"#)
    private static let parenTags = CompiledPattern(#"\((19\d{2}|20\d{2}|tamil|telugu|malayalam|kannada|hindi|punjabi|urdu|bengali|english|spanish|french|german|italian|portuguese|arabic|japanese|korean|chinese|turkish|russian|multi|4k|uhd|hd|1080p)\)"#, caseInsensitive: true)
    private static let qualityTokens = CompiledPattern(#"\b(4K|UHD|FHD|HD|2160p|1080p|720p|HEVC|H\.265)\b"#, caseInsensitive: true)
    private static let whitespaceRun = CompiledPattern(#"\s+"#)

    public typealias ParsedTitle = (cleanTitle: String, language: LanguageInfo, quality: String?, year: String?)
    private struct ParsedTitleBox { let value: ParsedTitle }
    private static let titleMemo = MemoCache<ParsedTitleBox>(countLimit: 40_000)

    /// The language an upload says it is in, as written: "Breaking Bad (Urdu)" is "Urdu".
    public static func statedLanguage(_ rawTitle: String) -> String {
        let tag = rawTitle.split(separator: "(").dropFirst().last?.prefix { $0 != ")" }
        if let tag, tag.count > 2, tag.allSatisfy({ $0.isLetter }) { return tag.capitalized }
        return parseTitle(rawTitle).language.name
    }

    public static func parseTitle(_ rawTitle: String) -> ParsedTitle {
        titleMemo.value(for: rawTitle) { ParsedTitleBox(value: computeTitle(rawTitle)) }.value
    }

    private static func computeTitle(_ rawTitle: String) -> ParsedTitle {
        var detectedLanguage = LanguageInfo(code: "en", name: "English", flag: "🇬🇧")
        for matcher in languageMatchers {
            if matcher.pattern.matches(rawTitle) {
                detectedLanguage = matcher.info
                break
            }
        }

        var quality: String?
        if uhd.matches(rawTitle) {
            quality = "4K"
        } else if fhd.matches(rawTitle) {
            quality = "1080p"
        } else if hdq.matches(rawTitle) {
            quality = "HD"
        }

        var year: String?
        if let match = yearPattern.firstMatch(in: rawTitle),
           let range = Range(match.range(at: 1), in: rawTitle) {
            year = String(rawTitle[range])
        }

        var clean = rawTitle
        for pattern in [bracketed, parenTags, qualityTokens] {
            clean = pattern.replacing(in: clean, with: " ")
        }
        clean = whitespaceRun.replacing(in: clean, with: " ").trimmingCharacters(in: .whitespacesAndNewlines)

        if clean.isEmpty { clean = rawTitle }
        return (clean, detectedLanguage, quality, year)
    }

    public static func groupByCanonicalTitle(_ items: [StalkerChannel]) -> [UnifiedMediaItem] {
        var groups: [String: [StalkerChannel]] = [:]
        var orderedKeys: [String] = []

        for item in items {
            let parsed = parseTitle(item.name)
            let yearKey = item.year ?? parsed.year ?? ""
            let key = "\(parsed.cleanTitle.lowercased())|\(yearKey)"
            if groups[key] == nil {
                orderedKeys.append(key)
            }
            groups[key, default: []].append(item)
        }

        return orderedKeys.compactMap { key in
            guard let group = groups[key], let first = group.first else { return nil }
            let firstParsed = parseTitle(first.name)
            let editions = group.map { ch -> MediaEdition in
                let p = parseTitle(ch.name)
                return MediaEdition(channel: ch, language: p.language, quality: p.quality, rawTitle: ch.name)
            }
            var seenLangs = Set<String>()
            let languages = editions.map(\.language).filter { seenLangs.insert($0.code).inserted }
            return UnifiedMediaItem(
                canonicalId: key,
                canonicalTitle: firstParsed.cleanTitle,
                year: first.year ?? firstParsed.year,
                logo: group.compactMap(\.logo).first,
                description: group.compactMap(\.description).first,
                hd: group.contains(where: \.hd),
                rating: group.compactMap(\.ratingImdb).first,
                isSeries: group.contains(where: \.isSeries),
                genres: group.compactMap(\.genresStr).first,
                editions: editions,
                languages: languages,
                primaryEdition: first
            )
        }
    }
}
