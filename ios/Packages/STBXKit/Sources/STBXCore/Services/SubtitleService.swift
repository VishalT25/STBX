import Foundation

public enum SubtitleEngine {
    public static func parseCues(from rawText: String) -> [SubtitleCue] {
        let trimmed = rawText.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return [] }

        let normalized = trimmed
            .replacingOccurrences(of: "\r\n", with: "\n")
            .replacingOccurrences(of: "\r", with: "\n")

        let blocks = normalized.components(separatedBy: "\n\n")
        var cues: [SubtitleCue] = []

        for block in blocks {
            let lines = block
                .components(separatedBy: "\n")
                .map { $0.trimmingCharacters(in: .whitespaces) }
                .filter { !$0.isEmpty }
            guard let first = lines.first else { continue }
            if first.hasPrefix("WEBVTT") || first.hasPrefix("NOTE") || first.hasPrefix("STYLE") {
                continue
            }

            guard let arrowIdx = lines.firstIndex(where: { $0.contains("-->") }) else { continue }
            let timeParts = lines[arrowIdx].components(separatedBy: "-->")
            guard timeParts.count >= 2 else { continue }

            let startStr = timeParts[0].trimmingCharacters(in: .whitespaces)
            let endRaw = timeParts[1].trimmingCharacters(in: .whitespaces)
            let endStr = endRaw.components(separatedBy: .whitespaces).first ?? endRaw

            guard let start = parseTimestamp(startStr),
                  let end = parseTimestamp(endStr),
                  end > start else { continue }

            let rawBody = lines[(arrowIdx + 1)...].joined(separator: "\n")
            var cleanBody = rawBody
                // HTML tags and ASS override blocks such as {\an8}.
                .replacingOccurrences(of: #"<[^>]*>|\{\\[^}]*\}"#, with: "", options: .regularExpression)
            for (entity, plain) in [("&amp;", "&"), ("&lt;", "<"), ("&gt;", ">"), ("&nbsp;", " "), ("&quot;", "\""), ("&#39;", "'")] {
                cleanBody = cleanBody.replacingOccurrences(of: entity, with: plain)
            }
            cleanBody = cleanBody.trimmingCharacters(in: .whitespacesAndNewlines)

            if !cleanBody.isEmpty {
                cues.append(SubtitleCue(start: start, end: end, text: cleanBody))
            }
        }

        return cues.sorted { $0.start < $1.start }
    }

    /// Subtitle files come in UTF-8, UTF-16 or a legacy Western encoding.
    public static func decode(_ data: Data) -> String {
        if data.starts(with: [0xFF, 0xFE]) || data.starts(with: [0xFE, 0xFF]),
           let text = String(data: data, encoding: .utf16) { return text }
        return String(data: data, encoding: .utf8)
            ?? String(data: data, encoding: .windowsCP1252)
            ?? String(decoding: data, as: UTF8.self)
    }

    public static func convertSrtToVtt(_ srtText: String) -> String {
        let cues = parseCues(from: srtText)
        guard !cues.isEmpty else { return "WEBVTT\n\n" }
        var output = "WEBVTT\n\n"
        for (idx, cue) in cues.enumerated() {
            output += "\(idx + 1)\n\(formatVttTimestamp(cue.start)) --> \(formatVttTimestamp(cue.end))\n\(cue.text)\n\n"
        }
        return output
    }

    public static func activeCueText(
        in cues: [SubtitleCue],
        at currentTime: TimeInterval,
        syncOffsetSec: Double = 0
    ) -> String {
        guard !cues.isEmpty else { return "" }
        let adjusted = currentTime + syncOffsetSec

        var low = 0
        var high = cues.count - 1
        while low <= high {
            let mid = (low + high) / 2
            let cue = cues[mid]
            if adjusted < cue.start {
                high = mid - 1
            } else if adjusted > cue.end {
                low = mid + 1
            } else {
                return cue.text
            }
        }
        return ""
    }

    private static func parseTimestamp(_ raw: String) -> TimeInterval? {
        let clean = raw.trimmingCharacters(in: .whitespaces).replacingOccurrences(of: ",", with: ".")
        let parts = clean.components(separatedBy: ":")
        if parts.count == 3,
           let h = Double(parts[0]),
           let m = Double(parts[1]),
           let s = Double(parts[2]) {
            return h * 3600 + m * 60 + s
        } else if parts.count == 2,
                  let m = Double(parts[0]),
                  let s = Double(parts[1]) {
            return m * 60 + s
        }
        return nil
    }

    private static func formatVttTimestamp(_ seconds: TimeInterval) -> String {
        let h = Int(seconds) / 3600
        let m = (Int(seconds) % 3600) / 60
        let s = seconds.truncatingRemainder(dividingBy: 60)
        return String(format: "%02d:%02d:%06.3f", h, m, s)
    }
}

/// OpenSubtitles.com. Searching is free; downloads count against a daily allowance, so each
/// file is kept and watching something again costs nothing.
public actor SubtitleService {
    public static let shared = SubtitleService()

    private static let api = "https://api.opensubtitles.com/api/v1/"

    private let session: URLSession = {
        let config = URLSessionConfiguration.ephemeral
        config.timeoutIntervalForRequest = 12
        return URLSession(configuration: config)
    }()

    /// The files for one film or episode, best first. `language` is an ISO 639-2 code ("eng").
    public func search(
        title: String, year: String? = nil, season: Int?, episode: Int?, language: String,
        frameRate: Double? = nil
    ) async throws -> [SubtitleResult] {
        let query = Self.clean(title)
        guard !query.isEmpty, var url = URLComponents(string: Self.api + "subtitles") else { return [] }
        // The service wants lowercase parameters in alphabetical order.
        url.queryItems = [
            episode.map { URLQueryItem(name: "episode_number", value: String($0)) },
            URLQueryItem(name: "languages", value: SubtitleLanguage.apiCode(language)),
            URLQueryItem(name: "query", value: query),
            season.map { URLQueryItem(name: "season_number", value: String($0)) }
        ].compactMap { $0 }
        guard let address = url.url else { return [] }

        let data = try await send(URLRequest(url: address))
        let rows = try JSONDecoder().decode(SearchPage.self, from: data).data.map(\.attributes)
        return Self.ranked(rows, title: query, year: year.flatMap { Int($0) }, language: language, frameRate: frameRate)
    }

    struct SearchPage: Decodable {
        struct Row: Decodable { let attributes: Attributes }
        let data: [Row]
    }

    struct Attributes: Decodable {
        struct File: Decodable {
            let file_id: Int
            let file_name: String?
        }
        struct Feature: Decodable {
            let title: String?
            let parent_title: String?
            let year: Int?
        }
        var download_count: Int?
        var hearing_impaired: Bool?
        var fps: Double?
        var ratings: Double?
        var from_trusted: Bool?
        var foreign_parts_only: Bool?
        var ai_translated: Bool?
        var machine_translated: Bool?
        var nb_cd: Int?
        var feature_details: Feature?
        var files: [File]
    }

    static func clean(_ title: String) -> String {
        title
            .replacingOccurrences(of: #"\([^)]*\)|\[[^\]]*\]"#, with: " ", options: .regularExpression)
            .replacingOccurrences(of: #"\s+"#, with: " ", options: .regularExpression)
            .trimmingCharacters(in: .whitespaces)
            .lowercased()
    }

    /// Accuracy first (right title and year, same frame rate, written by a person), then how much
    /// people trust it. Files that can't work (forced-only, split in parts) are dropped.
    static func ranked(
        _ rows: [Attributes], title: String, year: Int?, language: String, frameRate: Double?
    ) -> [SubtitleResult] {
        let scored = rows.compactMap { row -> (key: [Double], result: SubtitleResult)? in
            func flag(_ truth: Bool) -> Double { truth ? 1 : 0 }
            guard let file = row.files.first, row.foreign_parts_only != true, (row.nb_cd ?? 1) <= 1 else { return nil }

            let feature = row.feature_details
            let name = clean(feature?.parent_title ?? feature?.title ?? "")
            let rate = row.fps ?? 0
            let key = [
                flag(name == title),
                // An episode's year is its own, not the show's.
                flag(feature?.parent_title != nil || year == nil || feature?.year == year),
                flag(frameRate.map { rate == 0 || abs(rate - $0) < 0.5 } ?? true),
                flag(row.ai_translated != true && row.machine_translated != true),
                flag(row.hearing_impaired != true),
                log10(Double(row.download_count ?? 0) + 1) + flag(row.from_trusted == true) + (row.ratings ?? 0) / 10
            ]
            return (key, SubtitleResult(id: file.file_id, fileName: file.file_name ?? "Subtitles", languageCode: language))
        }
        return scored.sorted { $1.key.lexicographicallyPrecedes($0.key) }.prefix(15).map(\.result)
    }

    public func cues(for result: SubtitleResult) async throws -> [SubtitleCue] {
        let file = URL.cachesDirectory.appending(path: "subtitle-\(result.id).srt")
        if let saved = try? Data(contentsOf: file) {
            return SubtitleEngine.parseCues(from: SubtitleEngine.decode(saved))
        }
        struct Link: Decodable { let link: URL }
        var request = URLRequest(url: URL(string: Self.api + "download")!)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = try JSONSerialization.data(withJSONObject: ["file_id": result.id, "sub_format": "srt"])
        let link = try JSONDecoder().decode(Link.self, from: try await send(request)).link
        let (data, _) = try await session.data(from: link)
        let cues = SubtitleEngine.parseCues(from: SubtitleEngine.decode(data))
        guard !cues.isEmpty else { throw StalkerError.decodingError("That file has no readable subtitles. Try another.") }
        try? data.write(to: file, options: .atomic)
        return cues
    }

    private func send(_ request: URLRequest) async throws -> Data {
        let info = Bundle.main.infoDictionary
        guard let key = info?["OpenSubtitlesAPIKey"] as? String, !key.isEmpty else {
            throw StalkerError.networkError("Online subtitles aren't set up in this build.")
        }
        var request = request
        request.setValue(key, forHTTPHeaderField: "Api-Key")
        request.setValue("STBX v\(info?["CFBundleShortVersionString"] as? String ?? "1.0")", forHTTPHeaderField: "User-Agent")
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        guard let (data, response) = try? await session.data(for: request) else {
            throw StalkerError.networkError("Couldn't reach the subtitle service.")
        }
        switch (response as? HTTPURLResponse)?.statusCode ?? 0 {
        case 200: return data
        case 406: throw StalkerError.networkError("Today's subtitle download limit is used up. It resets at midnight UTC.")
        case 429: throw StalkerError.networkError("The subtitle service is busy. Try again in a moment.")
        case let status: throw StalkerError.networkError("The subtitle service answered with error \(status).")
        }
    }
}
