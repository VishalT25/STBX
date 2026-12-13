import Foundation

struct PortalRequestConfig: Sendable, Hashable {
    let portalURL: String
    let macAddress: String
    var serialNumber: String?
    var deviceId: String?
    var deviceId2: String?
    var signature: String?
    var hwVersion: String?
    var stbType: String?
    var sendHWInfo: Bool = false
    var allowInsecureTLS: Bool = false
    var autoRefreshExpiredSession: Bool = true
}

private struct Session: Sendable {
    let token: String
    let endpoint: URL
    let issuedAt: Date
    /// The verified (second-step) profile, so nothing has to ask again.
    let profile: JSON
}

/// What a portal answered, and where from: artwork paths are relative to that endpoint.
private struct Reply: Sendable {
    let js: JSON
    let endpoint: URL

    /// Rows of a list call, which portals send bare or wrapped in `data`.
    var rows: [JSON] { js["data"] == .null ? js.list : js["data"].list }
}

actor StalkerClient {
    static let shared = StalkerClient()

    private let delegate = PortalSessionDelegate()
    private let session: URLSession
    let cookieStore = CDNCookieStore()

    private var workingEndpoints: [String: URL] = [:]
    private var sessions: [String: Session] = [:]
    private var handshakes: [String: Task<Session, Error>] = [:]
    private var lastAutoRefresh: [String: Date] = [:]
    private var allChannelsCache: [String: (at: Date, channels: [StalkerChannel])] = [:]

    private let sessionTTL: TimeInterval = 300
    private let autoRefreshCooldown: TimeInterval = 60

    init() {
        let config = URLSessionConfiguration.ephemeral
        config.timeoutIntervalForRequest = 12
        config.timeoutIntervalForResource = 25
        config.httpCookieAcceptPolicy = .never
        config.httpShouldSetCookies = false
        session = URLSession(configuration: config, delegate: delegate, delegateQueue: nil)
    }

    func clearCache() async {
        workingEndpoints = [:]
        sessions = [:]
        handshakes.values.forEach { $0.cancel() }
        handshakes = [:]
        lastAutoRefresh = [:]
        allChannelsCache = [:]
        await cookieStore.clear()
    }

    // MARK: - Wire format

    /// Where a portal's API might live, given whatever address the viewer typed.
    static func candidateEndpoints(for raw: String) throws -> [URL] {
        var address = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !address.isEmpty else { throw StalkerError.invalidPortalURL("Portal URL cannot be empty.") }
        if !address.lowercased().hasPrefix("http") { address = "http://" + address }
        while address.hasSuffix("/") { address.removeLast() }
        if address.lowercased().hasSuffix("load.php"), let direct = URL(string: address) { return [direct] }

        let secure = address.lowercased().hasPrefix("https://")
        let rest = address.drop { $0 != ":" }
        let paths = [address, (secure ? "http" : "https") + rest].flatMap { host in
            let base = host.lowercased().hasSuffix("/c") ? String(host.dropLast(2)) : host
            return [base + "/c/server/load.php", base + "/server/load.php", base + "/stalker_portal/server/load.php", host]
        }
        var seen = Set<String>()
        let urls = paths.filter { seen.insert($0).inserted }.compactMap(URL.init(string:))
        guard !urls.isEmpty else { throw StalkerError.invalidPortalURL("Invalid portal URL: \(raw)") }
        return urls
    }

    /// The `js` payload of a reply. Portals prefix a comment, add PHP warnings around the
    /// object, or answer "Authorization failed" in plain text.
    static func payload(from data: Data, status: Int = 200) throws -> JSON {
        let text = String(data: data, encoding: .utf8) ?? String(data: data, encoding: .isoLatin1) ?? ""
        if text.localizedCaseInsensitiveContains("authorization failed") {
            throw StalkerError.sessionConflict("Authorization failed (portal rejected token or device verification).")
        }
        if let open = text.firstIndex(of: "{"), let close = text.lastIndex(of: "}"), open < close,
           let reply = try? JSONDecoder().decode(JSON.self, from: Data(text[open...close].utf8)),
           reply["js"] != .null {
            return reply["js"]
        }
        let preview = text.prefix(80).replacingOccurrences(of: "\n", with: " ")
        throw StalkerError.decodingError("Unexpected response from the portal (HTTP \(status)): \(preview)")
    }

    private static let episodePrefix = CompiledPattern(#"^\s*episode\s*\d+\s*[.:-]?\s*(\d{4}-\d{2}-\d{2}\s*[:-]\s*)?"#, caseInsensitive: true)

    /// "Episode 6. 2025-03-07 : The Ringmaster" -> "The Ringmaster". The number is shown separately.
    static func cleanEpisodeTitle(_ raw: String?) -> String? {
        guard let raw else { return nil }
        let cleaned = episodePrefix.replacing(in: raw, with: "").trimmingCharacters(in: .whitespaces)
        return cleaned.isEmpty ? raw : cleaned
    }

    /// Portals send artwork as a full URL, a server path ("/stalker_portal/screenshots/…"),
    /// or, for channel logos, a bare file name kept in the portal's `misc/logos` folder.
    static func artworkURL(_ raw: String?, endpoint: URL) -> String? {
        guard let raw = raw?.trimmingCharacters(in: .whitespaces), !raw.isEmpty else { return nil }
        if raw.lowercased().hasPrefix("http") { return raw }
        if raw.hasPrefix("/") { return URL(string: raw, relativeTo: endpoint)?.absoluteString }
        // .../stalker_portal/server/load.php -> .../stalker_portal/misc/logos/320/<file>
        let root = endpoint.deletingLastPathComponent().deletingLastPathComponent()
        return root.appending(path: "misc/logos/320/\(raw)").absoluteString
    }

    /// Portals that verify hardware answer a rejected device with `{"status": 1, "msg": ...}`.
    static func deviceRejection(in profile: JSON) -> String? {
        guard profile["status"].flag, let message = profile["msg"].text?.trimmingCharacters(in: .whitespaces) else { return nil }
        return "Your provider rejected this device (\(message)). Check the serial number, or ask them to reset the device lock."
    }

    // MARK: - Transport

    private func send(_ params: [String: String], to endpoint: URL, config: PortalRequestConfig, token: String?) async throws -> JSON {
        delegate.setAllowUntrustedTLS(config.allowInsecureTLS)
        delegate.allowHost(endpoint.host)

        var query = params.map { URLQueryItem(name: $0.key, value: $0.value) }
        query.append(URLQueryItem(name: "JsHttpRequest", value: "1-xml"))
        if let token, params["token"] == nil { query.append(URLQueryItem(name: "token", value: token)) }
        let headers = StalkerCrypto.buildMAGHeaders(macAddress: config.macAddress, token: token, targetURL: endpoint)

        func fetch(_ request: URLRequest) async throws -> (data: Data, status: Int) {
            var request = request
            headers.forEach { request.setValue($0.value, forHTTPHeaderField: $0.key) }
            let (data, response) = try await session.data(for: request)
            guard let http = response as? HTTPURLResponse else { return (data, 0) }
            await cookieStore.store(from: http, url: http.url ?? endpoint)
            if http.statusCode == 401 { throw StalkerError.sessionConflict("Authorization failed (HTTP 401).") }
            return (data, http.statusCode)
        }

        // GET first; some portals only accept a form POST.
        var url = URLComponents(url: endpoint, resolvingAgainstBaseURL: false)
        url?.queryItems = query
        if let getURL = url?.url {
            let reply = try await fetch(URLRequest(url: getURL))
            do {
                if (200..<400).contains(reply.status) { return try Self.payload(from: reply.data, status: reply.status) }
            } catch StalkerError.decodingError {}
        }
        var post = URLRequest(url: endpoint)
        post.httpMethod = "POST"
        post.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "Content-Type")
        post.httpBody = url?.percentEncodedQuery.map { Data($0.utf8) }
        let reply = try await fetch(post)
        return try Self.payload(from: reply.data, status: reply.status)
    }

    // MARK: - Session

    private func sessionKey(_ config: PortalRequestConfig) -> String {
        "\(config.portalURL.lowercased())|\(config.macAddress.uppercased())"
    }

    private func handshake(_ config: PortalRequestConfig, force: Bool = false) async throws -> Session {
        let key = sessionKey(config)
        if !force, let cached = sessions[key], Date().timeIntervalSince(cached.issuedAt) < sessionTTL { return cached }
        if let running = handshakes[key] { return try await running.value }

        let task = Task { try await signIn(config) }
        handshakes[key] = task
        defer { handshakes[key] = nil }
        let session = try await task.value
        sessions[key] = session
        return session
    }

    private func signIn(_ config: PortalRequestConfig) async throws -> Session {
        var endpoints = try Self.candidateEndpoints(for: config.portalURL)
        if let pinned = workingEndpoints[config.portalURL] {
            endpoints = [pinned] + endpoints.filter { $0 != pinned }
        }
        var lastError: Error = StalkerError.networkError("Unable to reach Stalker portal.")
        for endpoint in endpoints {
            do {
                if let session = try await signIn(config, at: endpoint) {
                    workingEndpoints[config.portalURL] = endpoint
                    return session
                }
            } catch StalkerError.sessionConflict(let message) {
                throw StalkerError.sessionConflict(message)
            } catch {
                lastError = error
            }
        }
        throw lastError
    }

    /// MAG250 handshake followed by the second-step profile check. Nil if this is not an API endpoint.
    private func signIn(_ config: PortalRequestConfig, at endpoint: URL) async throws -> Session? {
        let hardware = StalkerCrypto.deriveHardwareIdentity(
            macAddress: config.macAddress,
            serialNumber: config.serialNumber,
            deviceId: config.deviceId,
            deviceId2: config.deviceId2,
            signature: config.signature,
            hwVersion: config.hwVersion,
            stbType: config.stbType
        )
        let identity = ["type": "stb", "stb_type": hardware.stbType, "sn": hardware.serialNumber, "prehash": hardware.prehash]

        let hello = try await send(
            identity.merging(["action": "handshake", "token": ""]) { $1 },
            to: endpoint, config: config, token: nil
        )
        guard let token = hello["token"].text else { return nil }

        let metrics = try JSONSerialization.data(withJSONObject: [
            "mac": hardware.macAddress, "model": hardware.stbType, "type": "STB",
            "random": hello["random"].string ?? "", "sn": hardware.serialNumber
        ])
        var params = identity.merging([
            "action": "get_profile", "hd": "1", "not_valid_token": "0", "video_out": "hdmi", "num_banks": "2",
            "auth_second_step": "1", "metrics": String(bytes: metrics, encoding: .utf8) ?? "{}",
            "ver": "ImageDescription: 0.2.18-r14-pub-250; ImageDate: Fri Jan 15 15:20:44 EET 2016; PORTAL version: 5.1.0; API Version: JS API version: 328; STB API version: 134; Player Engine version: 0x566"
        ]) { $1 }
        if config.sendHWInfo {
            params["device_id"] = hardware.deviceId
            params["device_id2"] = hardware.deviceId2
            params["signature"] = hardware.signature
            params["hw_version"] = hardware.hwVersion
        }
        let profile = (try? await send(params, to: endpoint, config: config, token: token)) ?? .null
        if let rejection = Self.deviceRejection(in: profile) { throw StalkerError.sessionConflict(rejection) }
        return Session(token: token, endpoint: endpoint, issuedAt: Date(), profile: profile)
    }

    /// An authenticated call. A token that has aged out is renewed once; a fresh token being
    /// refused means another device took over, which the viewer should hear about.
    private func call(_ type: String, _ action: String, _ extra: [String: String] = [:], config: PortalRequestConfig) async throws -> Reply {
        let params = extra.merging(["type": type, "action": action]) { $1 }
        let key = sessionKey(config)
        var session = try await handshake(config)

        func attempt(_ session: Session) async throws -> Reply {
            let js = try await send(params, to: session.endpoint, config: config, token: session.token)
            if js["error"].string?.localizedCaseInsensitiveContains("authorization failed") == true {
                throw StalkerError.sessionConflict("Authorization failed.")
            }
            return Reply(js: js, endpoint: session.endpoint)
        }

        do {
            return try await attempt(session)
        } catch StalkerError.sessionConflict(let message) {
            let cooledDown = lastAutoRefresh[key].map { Date().timeIntervalSince($0) >= autoRefreshCooldown } ?? true
            guard config.autoRefreshExpiredSession, cooledDown,
                  Date().timeIntervalSince(session.issuedAt) >= sessionTTL else {
                throw StalkerError.sessionConflict(message)
            }
            lastAutoRefresh[key] = Date()
            session = try await handshake(config, force: true)
            return try await attempt(session)
        }
    }

    // MARK: - Paged lists (portals send 14 rows at a time)

    static func pageCount(in js: JSON, firstBatch: Int) -> Int {
        let total = js["total_items"].int ?? firstBatch
        let perPage = js["max_page_items"].int ?? firstBatch
        return perPage > 0 ? max(1, (total + perPage - 1) / perPage) : 1
    }

    private enum Ending { case exhausted, more, failed }

    /// Up to `limit` pages of an ordered list, and why it stopped.
    private func pages(
        _ type: String, _ extra: [String: String], from first: Int = 1, limit: Int, config: PortalRequestConfig
    ) async throws -> (rows: [JSON], endpoint: URL, ending: Ending) {
        @Sendable func page(_ number: Int) async throws -> Reply {
            try await call(type, "get_ordered_list", extra.merging(["p": String(number)]) { $1 }, config: config)
        }
        let head = try await page(first)
        var rows = head.rows
        let count = rows.isEmpty ? first : Self.pageCount(in: head.js, firstBatch: rows.count)
        let last = min(count, first + limit - 1)
        // Four pages at a time: much faster to open a list, without hammering the portal.
        for batch in stride(from: first + 1, through: last, by: 4) {
            let numbers = batch...min(last, batch + 3)
            let fetched = await withTaskGroup(of: (Int, [JSON]?).self) { group in
                for number in numbers {
                    group.addTask { (number, try? await page(number).rows) }
                }
                return await group.reduce(into: [Int: [JSON]]()) { $0[$1.0] = $1.1 }
            }
            for number in numbers {
                guard let next = fetched[number] else { return (rows, head.endpoint, .failed) }
                if next.isEmpty { return (rows, head.endpoint, .exhausted) }
                rows += next
            }
        }
        return (rows, head.endpoint, count > last ? .more : .exhausted)
    }

    /// Every row, for lists that must not be silently partial.
    private func allRows(_ extra: [String: String], config: PortalRequestConfig) async throws -> (rows: [JSON], endpoint: URL) {
        for _ in 1...2 {
            let result = try await pages("vod", extra, limit: 100, config: config)
            if result.ending != .failed { return (result.rows, result.endpoint) }
        }
        throw StalkerError.networkError("The portal stopped answering part-way through this list.")
    }

    // MARK: - Catalog

    private static let seriesName = CompiledPattern(#"(Season\s+\d+|S\d{1,2}E\d{1,2})"#, caseInsensitive: true)

    private static func channels(_ rows: [JSON], endpoint: URL, kind: MediaType? = nil) -> [StalkerChannel] {
        rows.compactMap { row in
            guard let id = row["id"].text else { return nil }
            let name = row["name"].string ?? "Channel \(id)"
            return StalkerChannel(
                id: id,
                name: name,
                number: row["number"].string,
                logo: artworkURL(row["logo"].text ?? row["screenshot_uri"].text, endpoint: endpoint),
                cmd: row["cmd"].string ?? "",
                tvGenreId: row["tv_genre_id"].string ?? row["category_id"].string ?? (kind == .vod ? "vod" : nil),
                hd: row["hd"].flag || name.localizedCaseInsensitiveContains("4K") || name.localizedCaseInsensitiveContains("HD"),
                curPlaying: row["cur_playing"].string,
                isSeries: kind == .series || row["is_series"].flag || row["is_season"].flag
                    || !row["series"].list.isEmpty || seriesName.matches(name),
                year: row["year"].string,
                description: row["description"].text ?? row["descr"].text,
                ratingImdb: row["rating_imdb"].string,
                genresStr: row["genres_str"].string
            )
        }
    }

    private static func genres(_ rows: [JSON], allTitle: String) -> [StalkerGenre] {
        var seen: Set<String> = ["all", "*", allTitle.lowercased()]
        return [StalkerGenre(id: "all", title: allTitle, alias: "all")] + rows.compactMap { row in
            guard let id = row["id"].text, !seen.contains(id) else { return nil }
            let title = (row["title"].text ?? row["name"].text ?? "Category \(id)").trimmingCharacters(in: .whitespaces)
            guard seen.insert(title.lowercased()).inserted else { return nil }
            seen.insert(id)
            return StalkerGenre(id: id, title: title, alias: row["alias"].string)
        }
    }

    private static func portalID(_ category: String) -> String {
        category == "all" || category.isEmpty ? "*" : category
    }

    func testConnection(config: PortalRequestConfig) async -> ConnectionDiagnostic {
        let start = Date()
        var latency: Int { max(1, Int(Date().timeIntervalSince(start) * 1000)) }
        do {
            // The handshake already ran the verified profile call. A second, bare get_profile
            // (no serial or device identity) makes strict portals answer "device_id mismatch".
            let session = try await handshake(config, force: true)
            let genres = try await getGenres(config: config)
            return ConnectionDiagnostic(
                success: true,
                latencyMs: latency,
                endpoint: session.endpoint.absoluteString,
                channelCount: max(0, genres.count - 1),
                tariffName: session.profile["tariff_plan_name"].string,
                expiryDate: session.profile["expire_billing_date"].string
            )
        } catch {
            return ConnectionDiagnostic(success: false, latencyMs: latency, error: error.localizedDescription)
        }
    }

    func getGenres(config: PortalRequestConfig) async throws -> [StalkerGenre] {
        Self.genres(try await call("itv", "get_genres", config: config).js.list, allTitle: "All Channels")
    }

    func getChannels(config: PortalRequestConfig, genreId: String = "all", maxPages: Int = 5) async throws -> [StalkerChannel] {
        let list = try await pages(
            "itv", ["genre": Self.portalID(genreId), "fav": "0", "sortby": "number"], limit: maxPages, config: config
        )
        return Self.channels(list.rows, endpoint: list.endpoint)
    }

    func getAllChannels(config: PortalRequestConfig) async throws -> [StalkerChannel] {
        let key = sessionKey(config)
        if let cached = allChannelsCache[key], Date().timeIntervalSince(cached.at) < 600 { return cached.channels }
        var channels: [StalkerChannel] = []
        if let reply = try? await call("itv", "get_all_channels", config: config) {
            channels = Self.channels(reply.rows, endpoint: reply.endpoint)
        }
        if channels.isEmpty { channels = try await getChannels(config: config, maxPages: 8) }
        allChannelsCache[key] = (Date(), channels)
        return channels
    }

    /// What is on now and next. Portals pad missing data with "No details available".
    func getShortEPG(config: PortalRequestConfig, channelId: String) async throws -> [StalkerEPGProgram] {
        let reply = try await call("itv", "get_short_epg", ["ch_id": channelId, "size": "10"], config: config)
        return Self.programs(reply.js.list, channelId: channelId)
    }

    /// One channel's programmes for today and tomorrow, in order. The portal's all-channel
    /// guide call is far too large to use, so the guide asks row by row.
    func getSchedule(config: PortalRequestConfig, channelId: String) async throws -> [StalkerEPGProgram] {
        var rows: [JSON] = []
        for offset in [0, 1] {
            let day = Date(timeIntervalSinceNow: Double(offset) * 86_400)
                .formatted(.iso8601.year().month().day().dateSeparator(.dash))
            var page = 1
            var count = 1
            repeat {
                let reply = try await call(
                    "epg", "get_simple_data_table", ["ch_id": channelId, "date": day, "p": String(page)], config: config
                )
                rows += reply.rows
                count = reply.rows.isEmpty ? 0 : Self.pageCount(in: reply.js, firstBatch: reply.rows.count)
                page += 1
            } while page <= min(count, 8)
        }
        var seen = Set<TimeInterval>()
        return Self.programs(rows, channelId: channelId)
            .filter { seen.insert($0.startTimestamp).inserted }
            .sorted { $0.startTimestamp < $1.startTimestamp }
    }

    static func programs(_ rows: [JSON], channelId: String) -> [StalkerEPGProgram] {
        rows.enumerated().compactMap { index, row in
            guard let name = row["name"].string,
                  ChannelBrandingParser.isMeaningfulInfo(name),
                  name.localizedCaseInsensitiveCompare("No details available") != .orderedSame,
                  let start = row["start_timestamp"].double,
                  let stop = row["stop_timestamp"].double, stop > start else { return nil }
            return StalkerEPGProgram(
                id: row["id"].string ?? "\(channelId)-\(index)",
                chId: channelId,
                name: name,
                descr: row["descr"].string,
                startTimestamp: start,
                stopTimestamp: stop,
                category: row["category"].string
            )
        }
    }

    /// Every upload a title search returns, across all its pages.
    func movieUploads(config: PortalRequestConfig, title: String) async throws -> [StalkerChannel] {
        let list = try await allRows(["search": title], config: config)
        return Self.channels(list.rows, endpoint: list.endpoint, kind: .vod)
    }

    /// Every playable file of one movie upload.
    func movieVersions(config: PortalRequestConfig, upload: StalkerChannel) async throws -> [MovieVersion] {
        try await call("vod", "get_ordered_list", ["movie_id": upload.id], config: config).rows.compactMap { row in
            guard let id = row["id"].string, row["cmd"].string?.contains("file_") == true else { return nil }
            return MovieVersion(fileID: id, name: row["name"].string ?? "Original", upload: upload)
        }
    }

    func getVodCategories(config: PortalRequestConfig) async throws -> [StalkerGenre] {
        Self.genres(try await call("vod", "get_categories", config: config).js.list, allTitle: "All Movies")
    }

    /// Four portal pages (about 56 titles) starting at `firstPage`, and whether more exist.
    func getVodItems(
        config: PortalRequestConfig, categoryId: String = "all", firstPage: Int = 1
    ) async throws -> (items: [StalkerChannel], hasMore: Bool) {
        let list = try await pages(
            "vod", ["category": Self.portalID(categoryId), "sortby": "added"], from: firstPage, limit: 4, config: config
        )
        return (Self.channels(list.rows, endpoint: list.endpoint, kind: .vod), list.ending != .exhausted)
    }

    func getSeriesCategories(config: PortalRequestConfig) async throws -> [StalkerGenre] {
        if let rows = try? await call("series", "get_categories", config: config).js.list, !rows.isEmpty {
            return Self.genres(rows, allTitle: "All Series")
        }
        return try await getVodCategories(config: config)
    }

    func getSeriesItems(
        config: PortalRequestConfig, categoryId: String = "all", firstPage: Int = 1
    ) async throws -> (items: [StalkerChannel], hasMore: Bool) {
        // Portals with a separate series catalog answer this; many serve series from VOD instead.
        let params = ["category": Self.portalID(categoryId), "p": "1", "sortby": "added"]
        if firstPage == 1, let reply = try? await call("series", "get_ordered_list", params, config: config),
           !reply.rows.isEmpty {
            return (Self.channels(reply.rows, endpoint: reply.endpoint, kind: .series), false)
        }
        let vod = try await getVodItems(config: config, categoryId: categoryId, firstPage: firstPage)
        return (vod.items.filter(\.isSeries), vod.hasMore)
    }

    private static func episode(_ row: JSON, index: Int, season: Int, seasonId: String?) -> StalkerSeriesEpisode {
        let id = row["id"].string ?? "\(seasonId ?? "")-e\(index + 1)"
        return StalkerSeriesEpisode(
            id: id,
            episodeNumber: row["series_number"].int ?? row["episode_number"].int ?? index + 1,
            seasonNumber: season,
            name: cleanEpisodeTitle(row["name"].text) ?? "Episode \(index + 1)",
            // Episodes inside a season often carry no cmd, and their id is not a file id:
            // createLink resolves the file from (movie, season, episode). Flat lists use the id.
            cmd: row["cmd"].string ?? (seasonId == nil ? "/media/file_\(id).mpg" : ""),
            thumbnail: row["screenshot_uri"].string,
            durationSeconds: row["duration"].int,
            ratingImdb: row["rating_imdb"].double,
            seasonId: seasonId
        )
    }

    private static func season(_ number: Int, id: String, episodes: [StalkerSeriesEpisode]) -> StalkerSeriesSeason {
        // Portals often list newest first; Play should start at episode 1.
        StalkerSeriesSeason(
            id: id, seasonNumber: number, name: "Season \(number)",
            episodes: episodes.sorted { $0.episodeNumber < $1.episodeNumber }
        )
    }

    func getSeriesDetails(config: PortalRequestConfig, seriesId: String) async throws -> [StalkerSeriesSeason] {
        let rows = try await allRows(["movie_id": seriesId], config: config).rows
        let containers: [(id: String, number: Int)] = rows.enumerated().compactMap { index, row in
            let isSeason = row["season_number"] != .null || row["season_name"] != .null
                || row["name"].string?.localizedCaseInsensitiveContains("season") == true
            return isSeason ? (row["id"].string ?? "\(seriesId)-s-\(index + 1)", row["season_number"].int ?? index + 1) : nil
        }

        // Some portals list episodes directly, with no season level.
        guard !containers.isEmpty else {
            let episodes = rows.enumerated().map { index, row in
                Self.episode(row, index: index, season: row["season_number"].int ?? 1, seasonId: nil)
            }
            return Dictionary(grouping: episodes, by: \.seasonNumber)
                .map { Self.season($0.key, id: "\(seriesId)-season-\($0.key)", episodes: $0.value) }
                .sorted { $0.seasonNumber < $1.seasonNumber }
        }

        // Seasons load in parallel: an 11-season show is 20+ page requests.
        return try await withThrowingTaskGroup(of: StalkerSeriesSeason.self) { group in
            for container in containers {
                group.addTask {
                    let list = try await self.allRows(["movie_id": seriesId, "season_id": container.id], config: config)
                    let episodes = list.rows.enumerated().map { index, row in
                        Self.episode(row, index: index, season: container.number, seasonId: container.id)
                    }
                    return Self.season(container.number, id: container.id, episodes: episodes)
                }
            }
            var seasons: [StalkerSeriesSeason] = []
            for try await season in group { seasons.append(season) }
            return seasons.sorted { $0.seasonNumber < $1.seasonNumber }
        }
    }

    // MARK: - Search

    private func search(_ kind: MediaType, _ query: String, config: PortalRequestConfig) async -> [StalkerChannel] {
        let type = switch kind {
        case .live: "itv"
        case .vod: "vod"
        case .series: "series"
        }
        let params = ["search": query, "p": "1"].merging(kind == .live ? ["genre": "*"] : [:]) { $1 }
        let reply = try? await call(type, "get_ordered_list", params, config: config)
        let found = reply.map { Self.channels($0.rows, endpoint: $0.endpoint, kind: kind == .live ? nil : kind) } ?? []
        guard kind == .live else { return found }

        // Many portals ignore `search` for live TV, so filter here, falling back to every channel.
        func matches(_ channel: StalkerChannel) -> Bool {
            channel.name.localizedCaseInsensitiveContains(query) || channel.number?.contains(query) == true
        }
        let local = found.filter(matches)
        if !local.isEmpty { return local }
        return ((try? await getAllChannels(config: config)) ?? []).filter(matches)
    }

    func searchCatalog(config: PortalRequestConfig, query: String) async throws -> [StalkerChannel] {
        let query = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !query.isEmpty else { return [] }
        async let live = search(.live, query, config: config)
        async let vod = search(.vod, query, config: config)
        async let series = search(.series, query, config: config)
        var seen = Set<String>()
        return Array(await (live + vod + series).filter { seen.insert($0.id).inserted }.prefix(150))
    }

    // MARK: - Playback links

    /// "ffmpeg http://…" -> "http://…"
    private static func stripped(_ command: String) -> String {
        var command = command.trimmingCharacters(in: .whitespacesAndNewlines)
        for prefix in ["ffmpeg ", "auto "] where command.lowercased().hasPrefix(prefix) {
            command = String(command.dropFirst(prefix.count)).trimmingCharacters(in: .whitespacesAndNewlines)
        }
        return command
    }

    private func playable(_ command: String) -> URL? {
        guard let url = URL(string: Self.stripped(command)), url.scheme?.hasPrefix("http") == true else { return nil }
        delegate.allowHost(url.host)
        return url
    }

    func createLink(
        config: PortalRequestConfig, cmd: String, isVod: Bool = false,
        movieId: String? = nil, seasonId: String? = nil, episodeId: String? = nil
    ) async throws -> URL {
        let command = Self.stripped(cmd)
        if let direct = playable(command) { return direct }

        var candidates = command.isEmpty ? [] : [command, "auto \(command)"]
        // A command that already names a file is a choice; don't swap it for the first file.
        if isVod, !command.hasPrefix("/media/file_"), let movieId, !movieId.isEmpty {
            var params = ["movie_id": movieId]
            params["season_id"] = seasonId
            params["episode_id"] = episodeId
            // Without a season the portal answers with season/episode containers, whose ids
            // are not file ids. Only accept real file rows.
            if let files = try? await call("vod", "get_ordered_list", params, config: config).rows,
               let file = files.first(where: { !$0["is_season"].flag && !$0["is_episode"].flag }),
               let id = file["id"].string {
                candidates.insert("/media/file_\(id).mpg", at: 0)
            }
        }

        for engine in isVod ? ["vod", "itv", "stb"] : ["itv", "vod", "stb"] {
            for candidate in candidates {
                guard let js = try? await call(engine, "create_link", ["cmd": candidate], config: config).js else { continue }
                let answer = js.list.first ?? js
                if let url = (answer["cmd"].text ?? answer["url"].text ?? answer.string).flatMap(playable) { return url }
            }
        }
        throw StalkerError.notFound("Unable to resolve playable stream URL.")
    }
}
