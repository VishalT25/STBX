import Foundation

/// A film or show as Trakt is told about it. Portals carry no catalog ids, so titles it is.
struct TraktTitle: Codable, Hashable, Sendable {
    let title: String
    var year: Int?

    init(title: String, year: Int? = nil) {
        self.title = title
        self.year = year
    }

    /// From a portal name such as "Dune (2021) [HIN] 4K".
    init(portalName: String, year: String?) {
        let parsed = MediaNormalization.parseTitle(portalName)
        self.init(title: parsed.cleanTitle, year: (year ?? parsed.year).flatMap { Int($0.prefix(4)) })
    }

    /// Spelling-insensitive identity, for matching Trakt's titles to the portal's.
    var key: String { String(title.lowercased().unicodeScalars.filter(CharacterSet.alphanumerics.contains)) }
}

enum TraktItem: Hashable, Sendable {
    case movie(TraktTitle)
    case episode(TraktTitle, season: Int, number: Int)

    var key: String {
        switch self {
        case .movie(let movie): "movie|\(movie.key)"
        case .episode(let show, let season, let number): "show|\(show.key)|\(season)|\(number)"
        }
    }
}

enum TraktListing: Hashable, Sendable {
    case movie(TraktTitle)
    case show(TraktTitle)

    var title: TraktTitle {
        switch self {
        case .movie(let title), .show(let title): title
        }
    }
}

/// What Trakt knows that the app shows: seen, half seen, and wanted.
struct TraktLibrary: Sendable {
    var watched: Set<String> = []
    /// Percent seen of anything part-way through, by item key.
    var progress: [String: Double] = [:]
    var watchlist: [TraktListing] = []
}

enum ScrobbleAction: String, Sendable { case start, pause, stop }

struct TraktCode: Decodable, Sendable {
    let device_code: String
    let user_code: String
    let verification_url: String
    let expires_in: Int
    let interval: Int
}

enum TraktError: LocalizedError {
    case status(Int)
    case codeExpired
    case declined

    var errorDescription: String? {
        switch self {
        case .status(let code): "Trakt answered with error \(code). Try again."
        case .codeExpired: "That code expired. Start again for a new one."
        case .declined: "Access was declined on Trakt."
        }
    }
}

actor TraktService {
    static let shared = TraktService()

    private struct Tokens: Codable {
        let access_token: String
        let refresh_token: String
        let expires_in: Double
        let created_at: Double
    }

    private static func bundled(_ key: String) -> String {
        Bundle.main.infoDictionary?[key] as? String ?? ""
    }

    /// Public by design: Trakt issues apps like this one no secret.
    private let clientID = bundled("TraktClientID")
    private let keychain = "trakt"
    private var refreshing: Task<Tokens, Error>?

    /// False in builds made without a Trakt client id, which then show nothing about Trakt.
    static var isConfigured: Bool { isReleased && !bundled("TraktClientID").isEmpty }
    /// Held back from 1.0 until sign-in and sync work; set to true to bring it back.
    private static let isReleased = false

    var isSignedIn: Bool { tokens != nil }

    private var tokens: Tokens? { KeychainStore.load(Tokens.self, for: keychain) }

    // MARK: - Sign in (device code)

    func requestCode() async throws -> TraktCode {
        try JSONDecoder().decode(TraktCode.self, from: await send("auth", "oauth/device/code", body: ["client_id": clientID]).0)
    }

    /// Waits for the viewer to approve the code on Trakt.
    func waitForApproval(_ code: TraktCode) async throws {
        let deadline = Date().addingTimeInterval(TimeInterval(code.expires_in))
        var interval = code.interval
        while Date() < deadline {
            try await Task.sleep(for: .seconds(interval))
            let body = ["code": code.device_code, "client_id": clientID]
            do {
                let data = try await send("auth", "oauth/device/token", body: body).0
                KeychainStore.save(try JSONDecoder().decode(Tokens.self, from: data), for: keychain)
                return
            } catch TraktError.status(400) {
                continue
            } catch TraktError.status(429) {
                interval += 1
            } catch TraktError.status(418) {
                throw TraktError.declined
            }
        }
        throw TraktError.codeExpired
    }

    func signOut() async {
        if let tokens {
            let body = ["token": tokens.access_token, "client_id": clientID]
            _ = try? await send("auth", "oauth/revoke", body: body)
        }
        KeychainStore.delete(keychain)
    }

    /// A usable access token, renewing it within a day of expiry. Refresh tokens work once,
    /// so concurrent callers share one renewal.
    private func accessToken() async throws -> String {
        guard let tokens else { throw TraktError.status(401) }
        if Date().timeIntervalSince1970 < tokens.created_at + tokens.expires_in - 86_400 { return tokens.access_token }
        if let refreshing { return try await refreshing.value.access_token }
        let body = [
            "refresh_token": tokens.refresh_token, "client_id": clientID,
            "redirect_uri": "urn:ietf:wg:oauth:2.0:oob", "grant_type": "refresh_token"
        ]
        let task = Task {
            let fresh = try JSONDecoder().decode(Tokens.self, from: await send("auth", "oauth/token", body: body).0)
            KeychainStore.save(fresh, for: keychain)
            return fresh
        }
        refreshing = task
        defer { refreshing = nil }
        return try await task.value.access_token
    }

    // MARK: - Transport

    private func send(_ host: String, _ path: String, body: [String: Any]? = nil, token: String? = nil) async throws -> (Data, HTTPURLResponse) {
        guard let url = URL(string: "https://\(host).trakt.tv/\(path)") else { throw TraktError.status(0) }
        var request = URLRequest(url: url, timeoutInterval: 20)
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("2", forHTTPHeaderField: "trakt-api-version")
        request.setValue(clientID, forHTTPHeaderField: "trakt-api-key")
        request.setValue("STBX", forHTTPHeaderField: "User-Agent")
        if let token { request.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization") }
        if let body {
            request.httpMethod = "POST"
            request.httpBody = try JSONSerialization.data(withJSONObject: body)
        }
        let (data, response) = try await URLSession.shared.data(for: request)
        guard let http = response as? HTTPURLResponse else { throw TraktError.status(0) }
        guard (200..<300).contains(http.statusCode) else { throw TraktError.status(http.statusCode) }
        return (data, http)
    }

    private func post(_ path: String, _ body: [String: Any]) async {
        guard let token = try? await accessToken() else { return }
        _ = try? await send("api", path, body: body, token: token)
    }

    private func pages(_ path: String) async throws -> [JSON] {
        let token = try await accessToken()
        var rows: [JSON] = []
        var page = 1
        var count = 1
        repeat {
            let (data, http) = try await send("api", "\(path)?page=\(page)&limit=250", token: token)
            rows += try JSONDecoder().decode(JSON.self, from: data).list
            count = http.value(forHTTPHeaderField: "X-Pagination-Page-Count").flatMap(Int.init) ?? 1
            page += 1
        } while page <= min(count, 20)
        return rows
    }

    // MARK: - Writing

    private static func object(_ title: TraktTitle) -> [String: Any] {
        var object: [String: Any] = ["title": title.title]
        object["year"] = title.year
        return object
    }

    /// Reports playback. Trakt records it as watched when it stops past 80%.
    func scrobble(_ action: ScrobbleAction, _ item: TraktItem, percent: Double) async {
        var body: [String: Any] = ["progress": min(100, max(0, percent))]
        switch item {
        case .movie(let movie):
            body["movie"] = Self.object(movie)
        case .episode(let show, let season, let number):
            body["show"] = Self.object(show)
            body["episode"] = ["season": season, "number": number]
        }
        await post("scrobble/\(action.rawValue)", body)
    }

    func setWatchlisted(_ listed: Bool, _ listing: TraktListing) async {
        let key = switch listing {
        case .movie: "movies"
        case .show: "shows"
        }
        await post(listed ? "sync/watchlist" : "sync/watchlist/remove", [key: [Self.object(listing.title)]])
    }

    func setWatched(_ watched: Bool, show: TraktTitle, episodes: [(season: Int, number: Int)]) async {
        var body = Self.object(show)
        body["seasons"] = Dictionary(grouping: episodes, by: \.season).map { season, list in
            ["number": season, "episodes": list.map { ["number": $0.number] }] as [String: Any]
        }
        await post(watched ? "sync/history" : "sync/history/remove", ["shows": [body]])
    }

    // MARK: - Reading

    private static func title(_ json: JSON) -> TraktTitle? {
        json["title"].text.map { TraktTitle(title: $0, year: json["year"].int) }
    }

    func library() async throws -> TraktLibrary {
        var library = TraktLibrary()
        for row in try await pages("sync/watched/movies") {
            if let movie = Self.title(row["movie"]) { library.watched.insert(TraktItem.movie(movie).key) }
        }
        for row in try await pages("sync/watched/shows") {
            guard let show = Self.title(row["show"]) else { continue }
            for season in row["seasons"].list {
                for episode in season["episodes"].list {
                    guard let s = season["number"].int, let e = episode["number"].int else { continue }
                    library.watched.insert(TraktItem.episode(show, season: s, number: e).key)
                }
            }
        }
        for row in try await pages("sync/playback") {
            let item: TraktItem?
            if let show = Self.title(row["show"]), let s = row["episode"]["season"].int, let e = row["episode"]["number"].int {
                item = .episode(show, season: s, number: e)
            } else {
                item = Self.title(row["movie"]).map(TraktItem.movie)
            }
            if let item, let percent = row["progress"].double { library.progress[item.key] = percent }
        }
        library.watchlist = try await pages("sync/watchlist").compactMap { row in
            if let movie = Self.title(row["movie"]) { return .movie(movie) }
            // Seasons and episodes on a watchlist stand for their show.
            return Self.title(row["show"]).map(TraktListing.show)
        }
        return library
    }
}
