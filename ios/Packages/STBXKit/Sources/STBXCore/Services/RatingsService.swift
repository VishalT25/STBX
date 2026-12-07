import Foundation

/// IMDb ratings from Cinemeta. Only real values: if there is no match or no score, there is
/// no rating. (An earlier version generated plausible numbers from a hash of the title.)
public actor RatingsService {
    public static let shared = RatingsService()

    private var cache: [String: MediaRatings?] = [:]
    private let session: URLSession = {
        let config = URLSessionConfiguration.ephemeral
        config.timeoutIntervalForRequest = 8
        return URLSession(configuration: config)
    }()

    public func getMediaRatings(title: String, year: String? = nil, isSeries: Bool = false) async -> MediaRatings? {
        let cleanTitle = MediaNormalization.parseTitle(title).cleanTitle
            .replacingOccurrences(of: #"\s*\([^)]*\)"#, with: "", options: .regularExpression)
        let key = "\(cleanTitle.lowercased())|\(year ?? "")|\(isSeries)"
        if let cached = cache[key] { return cached }

        let kind = isSeries ? "series" : "movie"
        guard let encoded = cleanTitle.addingPercentEncoding(withAllowedCharacters: .urlPathAllowed),
              let search = URL(string: "https://v3-cinemeta.strem.io/catalog/\(kind)/top/search=\(encoded).json"),
              let metas = await json(at: search)?["metas"] as? [[String: Any]] else { return nil }

        // The title must match; the first search hit alone is often a different film.
        let match = metas.first { meta in
            guard let name = meta["name"] as? String,
                  name.compare(cleanTitle, options: [.caseInsensitive, .diacriticInsensitive]) == .orderedSame
            else { return false }
            guard let year, let released = meta["releaseInfo"] as? String else { return true }
            return released.hasPrefix(year)
        }

        var result: MediaRatings?
        if let id = match?["id"] as? String,
           let detail = URL(string: "https://v3-cinemeta.strem.io/meta/\(kind)/\(id).json"),
           let meta = await json(at: detail)?["meta"] as? [String: Any],
           let raw = meta["imdbRating"] as? String,
           let value = Double(raw), value > 0 {
            result = MediaRatings(imdb: String(format: "%.1f", value))
        }
        cache[key] = result
        return result
    }

    /// Real per-episode scores from TVmaze (CC BY-SA; IMDb offers none for free).
    /// Empty when the show isn't found or has no scores.
    public func episodeScores(title: String) async -> [EpisodeScore] {
        let cleanTitle = MediaNormalization.parseTitle(title).cleanTitle
            .replacingOccurrences(of: #"\s*\([^)]*\)"#, with: "", options: .regularExpression)
        var components = URLComponents(string: "https://api.tvmaze.com/singlesearch/shows")
        components?.queryItems = [URLQueryItem(name: "q", value: cleanTitle), URLQueryItem(name: "embed", value: "episodes")]
        guard let url = components?.url,
              let show = await json(at: url),
              (show["name"] as? String)?.compare(cleanTitle, options: [.caseInsensitive, .diacriticInsensitive]) == .orderedSame,
              let episodes = (show["_embedded"] as? [String: Any])?["episodes"] as? [[String: Any]] else { return [] }
        return episodes.compactMap { row in
            guard let season = row["season"] as? Int,
                  let number = row["number"] as? Int,
                  let rating = (row["rating"] as? [String: Any])?["average"] as? Double else { return nil }
            return EpisodeScore(season: season, number: number, name: row["name"] as? String ?? "Episode \(number)", rating: rating)
        }
    }

    private func json(at url: URL) async -> [String: Any]? {
        guard let (data, _) = try? await session.data(from: url) else { return nil }
        return try? JSONSerialization.jsonObject(with: data) as? [String: Any]
    }
}

public struct EpisodeScore: Identifiable, Hashable, Sendable {
    public var id: Int { season * 1000 + number }
    public let season: Int
    public let number: Int
    public let name: String
    public let rating: Double
}
