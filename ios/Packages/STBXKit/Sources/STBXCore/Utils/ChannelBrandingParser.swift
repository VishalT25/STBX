import Foundation

public struct ParsedEventInfo: Sendable, Equatable {
    public let isEvent: Bool
    public let sportSymbol: String
    public let sportLabel: String
    public let timeString: String?
    public let teamA: String?
    public let teamB: String?
    public let cleanName: String
    public let displayInfo: String
    public let monogram: String
}

public enum ChannelBrandingParser {
    /// One alternation instead of eleven separate passes.
    private static let junk = CompiledPattern(
        #"no channel info|\[no info\]|^no info$|no epg|no information|^n/a$|^none$|^undefined$|^null$|^channel \d+$"#,
        caseInsensitive: true
    )
    private static let leadingTime = CompiledPattern(#"^(\d{1,2}:\d{2})\s*\|\s*(.*)$"#)
    private static let timezoneSuffix = CompiledPattern(#"\s*\|\s*(est|pst|cst|gmt|utc|cet|bst)\b"#, caseInsensitive: true)
    private static let qualityTokens = CompiledPattern(#"\b(4K|UHD|FHD|HD|1080p|720p|HEVC|H\.265)\b"#, caseInsensitive: true)
    private static let whitespaceRun = CompiledPattern(#"\s+"#)
    private static let versus = CompiledPattern(#"^(.*?)\s+(?:vs\.?|v|-)\s+(.*)$"#, caseInsensitive: true)
    private static let memo = MemoCache<ParsedEventInfo>(countLimit: 20_000)

    public static func isMeaningfulInfo(_ text: String?) -> Bool {
        guard let trimmed = text?.trimmingCharacters(in: .whitespacesAndNewlines), !trimmed.isEmpty else {
            return false
        }
        return !junk.matches(trimmed)
    }

    /// Called from view bodies for every visible card on every redraw, so results are memoized
    /// on the inputs that affect them.
    public static func parse(_ channel: StalkerChannel) -> ParsedEventInfo {
        let key = "\(channel.id)\u{1F}\(channel.name)\u{1F}\(channel.curPlaying ?? "")\u{1F}\(channel.epg.first?.name ?? "")"
        return memo.value(for: key) { compute(channel) }
    }

    private static func compute(_ channel: StalkerChannel) -> ParsedEventInfo {
        let rawName = channel.name.trimmingCharacters(in: .whitespacesAndNewlines)
        var timeString: String?
        var remaining = rawName

        if let match = leadingTime.firstMatch(in: rawName),
           let tRange = Range(match.range(at: 1), in: rawName),
           let rRange = Range(match.range(at: 2), in: rawName) {
            timeString = String(rawName[tRange])
            remaining = String(rawName[rRange]).trimmingCharacters(in: .whitespaces)
        }

        remaining = timezoneSuffix.replacing(in: remaining, with: "")
            .trimmingCharacters(in: .whitespaces)

        let cleanName = whitespaceRun.replacing(in: qualityTokens.replacing(in: remaining, with: ""), with: " ")
            .trimmingCharacters(in: .whitespaces)

        var teamA: String?
        var teamB: String?
        if let match = versus.firstMatch(in: cleanName),
           let aRange = Range(match.range(at: 1), in: cleanName),
           let bRange = Range(match.range(at: 2), in: cleanName) {
            teamA = String(cleanName[aRange]).trimmingCharacters(in: .whitespaces)
            teamB = String(cleanName[bRange]).trimmingCharacters(in: .whitespaces)
        }

        let lower = rawName.lowercased()
        let (symbol, label): (String, String) = {
            if ["suns", "hornets", "lakers", "warriors", "celtics", "nba", "basketball", "raptors", "knicks"].contains(where: lower.contains) {
                return ("basketball.fill", "Basketball")
            } else if ["pakistan", "sri lanka", "cricket", "ipl", "bcci", "t20", "odi"].contains(where: lower.contains) {
                return ("cricket.ball.fill", "Cricket")
            } else if ["soccer", "football", "fc", "arsenal", "chelsea", "liverpool", "real madrid", "barcelona", "manchester", "uefa", "fifa"].contains(where: lower.contains) {
                return ("soccerball", "Soccer")
            } else if ["ufc", "boxing", "fight", "wwe", "mma"].contains(where: lower.contains) {
                return ("figure.boxing", "Combat Sports")
            } else if ["f1", "nascar", "grand prix", "racing", "motogp"].contains(where: lower.contains) {
                return ("flag.checkered", "Motorsport")
            } else if ["nhl", "hockey", "maple leafs", "bruins", "oilers"].contains(where: lower.contains) {
                return ("hockey.puck.fill", "Hockey")
            } else if ["news", "cnn", "bbc", "cp24", "cbc", "msnbc", "fox news"].contains(where: lower.contains) {
                return ("newspaper.fill", "News")
            } else if ["movie", "cinema", "hbo", "showtime"].contains(where: lower.contains) {
                return ("film.fill", "Cinema")
            } else if ["sportsnet", "tsn", "espn", "dazn", "sky sports", "bein"].contains(where: lower.contains) {
                return ("trophy.fill", "Sports Network")
            } else {
                return ("antenna.radiowaves.left.and.right", "Live Broadcast")
            }
        }()

        let words = cleanName.split(separator: " ").filter { !$0.isEmpty }
        let monogram: String
        if words.count >= 2 {
            monogram = String((words[0].prefix(1) + words[1].prefix(1))).uppercased()
        } else {
            monogram = String(cleanName.prefix(2)).uppercased()
        }

        let displayInfo: String
        if let epgTitle = channel.epg.first?.name, isMeaningfulInfo(epgTitle) {
            displayInfo = epgTitle
        } else if isMeaningfulInfo(channel.curPlaying) {
            displayInfo = channel.curPlaying!
        } else if let timeString {
            displayInfo = "Starts at \(timeString)"
        } else {
            displayInfo = label
        }

        return ParsedEventInfo(
            isEvent: timeString != nil || (teamA != nil && teamB != nil),
            sportSymbol: symbol,
            sportLabel: label,
            timeString: timeString,
            teamA: teamA,
            teamB: teamB,
            cleanName: cleanName.isEmpty ? rawName : cleanName,
            displayInfo: displayInfo,
            monogram: monogram.isEmpty ? "TV" : monogram
        )
    }
}
