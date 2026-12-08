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

    /// Subtitle files arrive gzipped or plain, in UTF-8, UTF-16 or a legacy Western encoding.
    public static func decode(_ data: Data) -> String {
        let plain = gunzip(data) ?? data
        if plain.starts(with: [0xFF, 0xFE]) || plain.starts(with: [0xFE, 0xFF]),
           let text = String(data: plain, encoding: .utf16) { return text }
        return String(data: plain, encoding: .utf8)
            ?? String(data: plain, encoding: .windowsCP1252)
            ?? String(decoding: plain, as: UTF8.self)
    }

    /// Nil when `data` isn't gzip. Walks the optional header fields: files often embed their
    /// name, so the compressed stream does not start at a fixed offset.
    static func gunzip(_ data: Data) -> Data? {
        let bytes = [UInt8](data)
        guard bytes.count > 18, bytes[0] == 0x1F, bytes[1] == 0x8B, bytes[2] == 8 else { return nil }
        let flags = bytes[3]
        var offset = 10
        if flags & 0x04 != 0 { offset += 2 + Int(bytes[offset]) + Int(bytes[offset + 1]) << 8 }
        for flag: UInt8 in [0x08, 0x10] where flags & flag != 0 {
            while offset < bytes.count, bytes[offset] != 0 { offset += 1 }
            offset += 1
        }
        if flags & 0x02 != 0 { offset += 2 }
        guard offset < bytes.count - 8 else { return nil }
        // `.zlib` here means raw DEFLATE, which is what gzip wraps.
        return try? (Data(bytes[offset ..< bytes.count - 8]) as NSData).decompressed(using: .zlib) as Data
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

public actor SubtitleService {
    public static let shared = SubtitleService()

    private let session: URLSession = {
        let config = URLSessionConfiguration.ephemeral
        config.timeoutIntervalForRequest = 12
        return URLSession(configuration: config)
    }()

    /// The files for one film or episode, best first. `language` is an ISO 639-2 code ("eng").
    /// `duration` and `frameRate` describe the video, so files timed for another cut sink.
    /// Throws when the service can't be reached.
    public func search(
        title: String, season: Int?, episode: Int?, language: String,
        duration: Double? = nil, frameRate: Double? = nil
    ) async throws -> [SubtitleResult] {
        let query = Self.clean(title)
        var allowed = CharacterSet.urlPathAllowed
        allowed.remove("/")
        guard let encoded = query.addingPercentEncoding(withAllowedCharacters: allowed), !encoded.isEmpty else { return [] }

        // The service requires these path parameters in alphabetical order.
        var path = ""
        if let episode { path += "episode-\(episode)/" }
        path += "query-\(encoded)/"
        if let season { path += "season-\(season)/" }
        path += "sublanguageid-\(language)"
        guard let url = URL(string: "https://rest.opensubtitles.org/search/\(path)") else { return [] }

        let data = try await fetch(url)
        let rows = (try JSONSerialization.jsonObject(with: data) as? [[String: Any]]) ?? []
        return Self.ranked(rows, title: query, language: language, duration: duration, frameRate: frameRate)
    }

    static func clean(_ title: String) -> String {
        title
            .replacingOccurrences(of: #"\([^)]*\)|\[[^\]]*\]"#, with: " ", options: .regularExpression)
            .replacingOccurrences(of: #"\s+"#, with: " ", options: .regularExpression)
            .trimmingCharacters(in: .whitespaces)
            .lowercased()
    }

    /// Accuracy first (right film, ends where the video does, same frame rate), then how much
    /// people trust it. Files that can't work (forced-only, split in parts, reported bad) are dropped.
    static func ranked(
        _ rows: [[String: Any]], title: String, language: String, duration: Double?, frameRate: Double?
    ) -> [SubtitleResult] {
        let scored = rows.compactMap { row -> (key: [Double], result: SubtitleResult)? in
            func text(_ key: String) -> String { (row[key] as? String) ?? "" }
            func number(_ key: String) -> Double { Double(text(key)) ?? 0 }
            func flag(_ truth: Bool) -> Double { truth ? 1 : 0 }

            guard let id = row["IDSubtitleFile"] as? String,
                  let link = row["SubDownloadLink"] as? String,
                  ["srt", "vtt", ""].contains(text("SubFormat").lowercased()),
                  text("SubForeignPartsOnly") != "1", text("SubBad") != "1", number("SubSumCD") <= 1 else { return nil }

            let end = text("SubLastTS").split(separator: ":").reduce(0) { $0 * 60 + (Double($1) ?? 0) }
            // Dialogue stops before the credits do, never after the video.
            let fits = duration.map { end > $0 * 0.75 && end < $0 + 30 } ?? true
            let rate = number("MovieFPS")
            let sameRate = frameRate.map { rate == 0 || abs(rate - $0) < 0.5 } ?? true
            let trust = log10(number("SubDownloadsCnt") + 1)
                + flag(text("SubFromTrusted") == "1") + number("SubRating") / 10

            let result = SubtitleResult(
                id: id,
                fileName: (row["SubFileName"] as? String) ?? "Subtitles",
                languageName: (row["LanguageName"] as? String) ?? language,
                languageCode: language,
                downloadURL: link,
                downloadCount: Int(number("SubDownloadsCnt"))
            )
            let key = [
                flag(clean(text("MovieName")) == title || !text("SeriesSeason").isEmpty && text("SeriesSeason") != "0"),
                flag(fits), flag(sameRate),
                flag(text("SubAutoTranslation") != "1"),
                flag(text("SubHearingImpaired") != "1"),
                trust
            ]
            return (key, result)
        }
        return scored.sorted { $1.key.lexicographicallyPrecedes($0.key) }.prefix(15).map(\.result)
    }

    public func downloadCues(from link: String) async throws -> [SubtitleCue] {
        guard let url = URL(string: link) else { throw StalkerError.notFound("That subtitle link is invalid.") }
        let cues = SubtitleEngine.parseCues(from: SubtitleEngine.decode(try await fetch(url)))
        guard !cues.isEmpty else { throw StalkerError.decodingError("That file has no readable subtitles. Try another.") }
        return cues
    }

    /// One retry: the free service drops requests now and then.
    private func fetch(_ url: URL) async throws -> Data {
        var request = URLRequest(url: url)
        request.setValue("TemporaryUserAgent", forHTTPHeaderField: "User-Agent")
        var status = 0
        for attempt in 0..<2 {
            if attempt > 0 { try await Task.sleep(for: .seconds(1)) }
            guard let (data, response) = try? await session.data(for: request) else { continue }
            status = (response as? HTTPURLResponse)?.statusCode ?? 0
            if status == 200 { return data }
        }
        throw StalkerError.networkError(status == 0
            ? "Couldn't reach the subtitle service."
            : "The subtitle service answered with error \(status). Try again in a moment.")
    }
}
