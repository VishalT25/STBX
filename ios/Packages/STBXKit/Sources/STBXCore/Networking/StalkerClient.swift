import Foundation

public struct PortalRequestConfig: Sendable, Hashable {
    public let portalURL: String
    public let macAddress: String
    public let serialNumber: String?
    public let deviceId: String?
    public let deviceId2: String?
    public let signature: String?
    public let hwVersion: String?
    public let stbType: String?
    public let sendHWInfo: Bool
    public let allowInsecureTLS: Bool
    public let autoRefreshExpiredSession: Bool

    public init(
        portalURL: String,
        macAddress: String,
        serialNumber: String? = nil,
        deviceId: String? = nil,
        deviceId2: String? = nil,
        signature: String? = nil,
        hwVersion: String? = nil,
        stbType: String? = nil,
        sendHWInfo: Bool = false,
        allowInsecureTLS: Bool = false,
        autoRefreshExpiredSession: Bool = true
    ) {
        self.portalURL = portalURL
        self.macAddress = macAddress
        self.serialNumber = serialNumber
        self.deviceId = deviceId
        self.deviceId2 = deviceId2
        self.signature = signature
        self.hwVersion = hwVersion
        self.stbType = stbType
        self.sendHWInfo = sendHWInfo
        self.allowInsecureTLS = allowInsecureTLS
        self.autoRefreshExpiredSession = autoRefreshExpiredSession
    }
}

private struct CachedSession {
    let token: String
    let random: String
    let endpoint: URL
    let issuedAt: Date
    /// From the verified (second-step) profile call, so nothing has to ask again.
    var tariffName: String? = nil
    var expiryDate: String? = nil
}

public actor StalkerClient {
    public static let shared = StalkerClient()

    private let delegate = PortalSessionDelegate()
    private let session: URLSession
    public let cookieStore = CDNCookieStore()

    private var workingEndpointCache: [String: URL] = [:]
    private var sessionCache: [String: CachedSession] = [:]
    private var inFlightHandshakes: [String: Task<CachedSession, Error>] = [:]
    private var lastAutoRefreshAt: [String: Date] = [:]
    private var itvChannelsCache: [String: (timestamp: Date, channels: [StalkerChannel])] = [:]

    private let sessionTTL: TimeInterval = 300 // 5 minutes
    private let autoRefreshCooldown: TimeInterval = 60

    public init() {
        let config = URLSessionConfiguration.ephemeral
        config.timeoutIntervalForRequest = 12
        config.timeoutIntervalForResource = 25
        config.httpCookieAcceptPolicy = .never
        config.httpShouldSetCookies = false
        self.session = URLSession(configuration: config, delegate: delegate, delegateQueue: nil)
    }

    public func clearCache() async {
        workingEndpointCache.removeAll()
        sessionCache.removeAll()
        inFlightHandshakes.values.forEach { $0.cancel() }
        inFlightHandshakes.removeAll()
        lastAutoRefreshAt.removeAll()
        itvChannelsCache.removeAll()
        await cookieStore.clear()
    }

    // MARK: - Endpoint Resolution & JSON Parsing

    public nonisolated static func candidateEndpoints(for rawPortalURL: String) throws -> [URL] {
        var trimmed = rawPortalURL.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else {
            throw StalkerError.invalidPortalURL("Portal URL cannot be empty.")
        }
        if !trimmed.lowercased().hasPrefix("http://") && !trimmed.lowercased().hasPrefix("https://") {
            trimmed = "http://\(trimmed)"
        }
        while trimmed.hasSuffix("/") {
            trimmed.removeLast()
        }
        if trimmed.lowercased().hasSuffix("load.php"), let direct = URL(string: trimmed) {
            return [direct]
        }

        var hosts = [trimmed]
        if trimmed.lowercased().hasPrefix("http://") {
            hosts.append("https://" + trimmed.dropFirst("http://".count))
        } else if trimmed.lowercased().hasPrefix("https://") {
            hosts.append("http://" + trimmed.dropFirst("https://".count))
        }

        var candidates: [URL] = []
        for host in hosts {
            let paths: [String]
            if host.lowercased().hasSuffix("/c") {
                let base = String(host.dropLast(2))
                paths = [
                    "\(host)/server/load.php",
                    "\(base)/server/load.php",
                    "\(base)/stalker_portal/server/load.php",
                    host
                ]
            } else {
                paths = [
                    "\(host)/c/server/load.php",
                    "\(host)/server/load.php",
                    "\(host)/stalker_portal/server/load.php",
                    host
                ]
            }
            for p in paths {
                if let url = URL(string: p), !candidates.contains(url) {
                    candidates.append(url)
                }
            }
        }
        guard !candidates.isEmpty else {
            throw StalkerError.invalidPortalURL("Invalid portal URL: \(rawPortalURL)")
        }
        return candidates
    }

    public nonisolated static func parseStalkerJSON(data: Data, statusCode: Int = 200, endpoint: URL? = nil) throws -> [String: Any] {
        guard var raw = String(data: data, encoding: .utf8) ?? String(data: data, encoding: .isoLatin1) else {
            throw StalkerError.decodingError("Unreadable portal response encoding (HTTP \(statusCode)).")
        }
        raw = raw.trimmingCharacters(in: .whitespacesAndNewlines)
        if raw.lowercased().contains("authorization failed") {
            throw StalkerError.sessionConflict("Authorization failed (portal rejected token or device verification).")
        }
        if raw.hasPrefix("/*-json-*/") {
            raw = String(raw.dropFirst("/*-json-*/".count)).trimmingCharacters(in: .whitespacesAndNewlines)
        }
        if let firstBrace = raw.firstIndex(of: "{"), let lastBrace = raw.lastIndex(of: "}") {
            let sliced = String(raw[firstBrace...lastBrace])
            if let cleanData = sliced.data(using: .utf8),
               let json = try? JSONSerialization.jsonObject(with: cleanData) as? [String: Any],
               json["js"] != nil || json["data"] != nil || json["token"] != nil {
                return json
            }
        }
        if let fullData = raw.data(using: .utf8),
           let json = try? JSONSerialization.jsonObject(with: fullData) as? [String: Any] {
            return json
        }
        let preview = String(raw.prefix(80)).replacingOccurrences(of: "\n", with: " ")
        let hostLabel = endpoint?.path ?? "portal"
        throw StalkerError.decodingError("Unexpected non-JSON response from \(hostLabel) (HTTP \(statusCode)): \(preview)")
    }

    // MARK: - Low-Level Portal Requests

    private func sessionKey(for config: PortalRequestConfig) -> String {
        "\(config.portalURL.lowercased())|\(config.macAddress.uppercased())"
    }

    private func sendPortalRequest(
        endpoint: URL,
        params: [String: String],
        config: PortalRequestConfig,
        token: String?
    ) async throws -> [String: Any] {
        delegate.setAllowUntrustedTLS(config.allowInsecureTLS)
        delegate.allowHost(endpoint.host)

        var queryItems = params.map { URLQueryItem(name: $0.key, value: $0.value) }
        queryItems.append(URLQueryItem(name: "JsHttpRequest", value: "1-xml"))
        if let token, !token.isEmpty, params["token"] == nil {
            queryItems.append(URLQueryItem(name: "token", value: token))
        }

        let headers = StalkerCrypto.buildMAGHeaders(
            macAddress: config.macAddress,
            token: token,
            targetURL: endpoint
        )

        var getComponents = URLComponents(url: endpoint, resolvingAgainstBaseURL: false)
        getComponents?.queryItems = queryItems
        if let getURL = getComponents?.url {
            var request = URLRequest(url: getURL)
            request.httpMethod = "GET"
            headers.forEach { request.setValue($0.value, forHTTPHeaderField: $0.key) }

            let (data, response) = try await session.data(for: request)
            if let http = response as? HTTPURLResponse {
                await cookieStore.store(from: http, url: http.url ?? getURL)
                if (200..<400).contains(http.statusCode) {
                    do {
                        return try Self.parseStalkerJSON(data: data, statusCode: http.statusCode, endpoint: endpoint)
                    } catch let err as StalkerError {
                        if case .sessionConflict = err { throw err }
                    }
                }
            }
        }

        // POST application/x-www-form-urlencoded fallback
        var postRequest = URLRequest(url: endpoint)
        postRequest.httpMethod = "POST"
        headers.forEach { postRequest.setValue($0.value, forHTTPHeaderField: $0.key) }
        postRequest.setValue("application/x-www-form-urlencoded", forHTTPHeaderField: "Content-Type")

        var formComponents = URLComponents()
        formComponents.queryItems = queryItems
        postRequest.httpBody = formComponents.percentEncodedQuery?.data(using: .utf8)

        let (postData, postResp) = try await session.data(for: postRequest)
        let statusCode = (postResp as? HTTPURLResponse)?.statusCode ?? 0
        if let http = postResp as? HTTPURLResponse {
            await cookieStore.store(from: http, url: http.url ?? endpoint)
            if http.statusCode == 401 {
                throw StalkerError.sessionConflict("Authorization failed (HTTP 401).")
            }
        }
        return try Self.parseStalkerJSON(data: postData, statusCode: statusCode, endpoint: endpoint)
    }

    private static let episodePrefix = CompiledPattern(#"^\s*episode\s*\d+\s*[.:-]?\s*(\d{4}-\d{2}-\d{2}\s*[:-]\s*)?"#, caseInsensitive: true)

    /// "Episode 6. 2025-03-07 : The Ringmaster" -> "The Ringmaster". The number is shown separately.
    nonisolated static func cleanEpisodeTitle(_ raw: String?) -> String? {
        guard let raw else { return nil }
        let cleaned = episodePrefix.replacing(in: raw, with: "").trimmingCharacters(in: .whitespaces)
        return cleaned.isEmpty ? raw : cleaned
    }

    private static let endpointKey = "_stbx_endpoint"

    /// Portals send artwork as a full URL, a server path ("/stalker_portal/screenshots/…"),
    /// or, for channel logos, a bare file name kept in the portal's `misc/logos` folder.
    nonisolated static func artworkURL(_ raw: String?, endpoint: URL?) -> String? {
        guard let raw = raw?.trimmingCharacters(in: .whitespaces), !raw.isEmpty else { return nil }
        if raw.lowercased().hasPrefix("http") { return raw }
        guard let endpoint else { return nil }
        if raw.hasPrefix("/") {
            return URL(string: raw, relativeTo: endpoint)?.absoluteString
        }
        // .../stalker_portal/server/load.php -> .../stalker_portal/misc/logos/320/<file>
        let root = endpoint.deletingLastPathComponent().deletingLastPathComponent()
        return root.appending(path: "misc/logos/320/\(raw)").absoluteString
    }

    /// Portals that verify hardware answer a rejected device with `{"status": 1, "msg": ...}`.
    nonisolated static func deviceRejection(in js: [String: Any]?) -> String? {
        guard let js else { return nil }
        let status = (js["status"] as? Int) ?? Int((js["status"] as? String) ?? "")
        guard status == 1, let msg = (js["msg"] as? String)?.trimmingCharacters(in: .whitespaces), !msg.isEmpty else {
            return nil
        }
        return "Your provider rejected this device (\(msg)). Check the serial number, or ask them to reset the device lock."
    }

    private func isAuthorizationFailure(_ json: [String: Any]) -> Bool {
        if let text = json["text"] as? String, text.lowercased().contains("authorization failed") {
            return true
        }
        if let error = json["error"] as? String, error.lowercased().contains("authorization failed") {
            return true
        }
        if let js = json["js"] as? [String: Any],
           let error = js["error"] as? String, error.lowercased().contains("authorization failed") {
            return true
        }
        if let jsStr = json["js"] as? String, jsStr.lowercased().contains("authorization failed") {
            return true
        }
        return false
    }

    // MARK: - Handshake & Session Management

    private func performHandshake(config: PortalRequestConfig, force: Bool) async throws -> CachedSession {
        let key = sessionKey(for: config)
        if !force, let cached = sessionCache[key], Date().timeIntervalSince(cached.issuedAt) < sessionTTL {
            return cached
        }
        if let existingTask = inFlightHandshakes[key] {
            return try await existingTask.value
        }

        let task = Task<CachedSession, Error> {
            let hw = StalkerCrypto.deriveHardwareIdentity(
                macAddress: config.macAddress,
                serialNumber: config.serialNumber,
                deviceId: config.deviceId,
                deviceId2: config.deviceId2,
                signature: config.signature,
                hwVersion: config.hwVersion,
                stbType: config.stbType
            )

            let endpoints: [URL]
            if let pinned = workingEndpointCache[config.portalURL] {
                endpoints = [pinned] + (try Self.candidateEndpoints(for: config.portalURL)).filter { $0 != pinned }
            } else {
                endpoints = try Self.candidateEndpoints(for: config.portalURL)
            }

            var lastError: Error = StalkerError.networkError("Unable to reach Stalker portal.")
            for endpoint in endpoints {
                do {
                    let json = try await sendPortalRequest(
                        endpoint: endpoint,
                        params: [
                            "type": "stb",
                            "action": "handshake",
                            "token": "",
                            "stb_type": hw.stbType,
                            "sn": hw.serialNumber,
                            "prehash": hw.prehash
                        ],
                        config: config,
                        token: nil
                    )

                    if isAuthorizationFailure(json) {
                        throw StalkerError.sessionConflict("Portal rejected MAC handshake (authorization failed).")
                    }
                    guard let js = json["js"] as? [String: Any],
                          let token = js["token"] as? String, !token.isEmpty else {
                        continue
                    }

                    let random = (js["random"] as? String) ?? ""
                    workingEndpointCache[config.portalURL] = endpoint

                    // Second-step MAG250 profile verification
                    let metricsDict: [String: Any] = [
                        "mac": hw.macAddress,
                        "model": hw.stbType,
                        "type": "STB",
                        "random": random,
                        "sn": hw.serialNumber
                    ]
                    let metricsData = try JSONSerialization.data(withJSONObject: metricsDict)
                    let metricsString = String(data: metricsData, encoding: .utf8) ?? "{}"

                    var profileParams: [String: String] = [
                        "type": "stb",
                        "action": "get_profile",
                        "hd": "1",
                        "not_valid_token": "0",
                        "video_out": "hdmi",
                        "num_banks": "2",
                        "auth_second_step": "1",
                        "stb_type": hw.stbType,
                        "sn": hw.serialNumber,
                        "metrics": metricsString,
                        "prehash": hw.prehash,
                        "ver": "ImageDescription: 0.2.18-r14-pub-250; ImageDate: Fri Jan 15 15:20:44 EET 2016; PORTAL version: 5.1.0; API Version: JS API version: 328; STB API version: 134; Player Engine version: 0x566"
                    ]
                    if config.sendHWInfo {
                        profileParams["device_id"] = hw.deviceId
                        profileParams["device_id2"] = hw.deviceId2
                        profileParams["signature"] = hw.signature
                        profileParams["hw_version"] = hw.hwVersion
                    }

                    let profile = try? await sendPortalRequest(
                        endpoint: endpoint,
                        params: profileParams,
                        config: config,
                        token: token
                    )
                    let profileJS = profile?["js"] as? [String: Any]
                    if let rejection = Self.deviceRejection(in: profileJS) {
                        throw StalkerError.sessionConflict(rejection)
                    }

                    let cached = CachedSession(
                        token: token,
                        random: random,
                        endpoint: endpoint,
                        issuedAt: Date(),
                        tariffName: profileJS?["tariff_plan_name"] as? String,
                        expiryDate: profileJS?["expire_billing_date"] as? String
                    )
                    sessionCache[key] = cached
                    return cached
                } catch StalkerError.sessionConflict(let msg) {
                    throw StalkerError.sessionConflict(msg)
                } catch {
                    lastError = error
                }
            }
            throw lastError
        }

        inFlightHandshakes[key] = task
        defer { inFlightHandshakes.removeValue(forKey: key) }
        return try await task.value
    }

    /// Executes an authenticated portal call with Fire-Stick-safe token-age refresh rules.
    private func requestAuthenticated(
        params: [String: String],
        config: PortalRequestConfig
    ) async throws -> [String: Any] {
        let key = sessionKey(for: config)
        let cached = try await performHandshake(config: config, force: false)
        let tokenAge = Date().timeIntervalSince(cached.issuedAt)

        do {
            let json = try await sendPortalRequest(
                endpoint: cached.endpoint,
                params: params,
                config: config,
                token: cached.token
            )
            if isAuthorizationFailure(json) {
                throw StalkerError.sessionConflict("Authorization failed")
            }
            // Artwork paths in rows are relative to the endpoint that answered.
            var stamped = json
            stamped[Self.endpointKey] = cached.endpoint.absoluteString
            return stamped
        } catch StalkerError.sessionConflict(let msg) {
            // Fresh token (< 5 min): another device (e.g. Fire Stick) took over -> surface conflict immediately.
            let canAutoRefresh = tokenAge >= sessionTTL
                && config.autoRefreshExpiredSession
                && (lastAutoRefreshAt[key].map { Date().timeIntervalSince($0) >= autoRefreshCooldown } ?? true)

            guard canAutoRefresh else {
                throw StalkerError.sessionConflict(msg)
            }

            lastAutoRefreshAt[key] = Date()
            sessionCache.removeValue(forKey: key)
            let refreshed = try await performHandshake(config: config, force: true)
            let retryJSON = try await sendPortalRequest(
                endpoint: refreshed.endpoint,
                params: params,
                config: config,
                token: refreshed.token
            )
            if isAuthorizationFailure(retryJSON) {
                throw StalkerError.sessionConflict("Authorization failed after session refresh.")
            }
            return retryJSON
        }
    }

    // MARK: - Public Stalker API Methods

    public func testConnection(config: PortalRequestConfig) async -> ConnectionDiagnostic {
        let start = Date()
        do {
            // The handshake already ran the verified profile call. A second, bare get_profile
            // (no serial or device identity) makes strict portals answer "device_id mismatch".
            let session = try await performHandshake(config: config, force: true)
            let genres = try await getGenres(config: config)
            let tariff = session.tariffName
            let expiry = session.expiryDate
            let latency = max(1, Int(Date().timeIntervalSince(start) * 1000))
            return ConnectionDiagnostic(
                success: true,
                latencyMs: latency,
                endpoint: session.endpoint.absoluteString,
                channelCount: max(0, genres.count - 1),
                tariffName: tariff,
                expiryDate: expiry
            )
        } catch {
            let latency = max(1, Int(Date().timeIntervalSince(start) * 1000))
            return ConnectionDiagnostic(
                success: false,
                latencyMs: latency,
                error: error.localizedDescription
            )
        }
    }

    public func getGenres(config: PortalRequestConfig) async throws -> [StalkerGenre] {
        let json = try await requestAuthenticated(params: ["type": "itv", "action": "get_genres"], config: config)
        let rows = (json["js"] as? [[String: Any]]) ?? []
        return deduplicateGenres(rows: rows, allTitle: "All Channels")
    }

    public func getChannels(config: PortalRequestConfig, genreId: String = "all", maxPages: Int = 5) async throws -> [StalkerChannel] {
        let targetGenre = (genreId == "all" || genreId.isEmpty) ? "*" : genreId
        let page1 = try await requestAuthenticated(
            params: [
                "type": "itv",
                "action": "get_ordered_list",
                "genre": targetGenre,
                "fav": "0",
                "sortby": "number",
                "p": "1"
            ],
            config: config
        )

        var channels = parseChannelRows(from: page1)
        let js = page1["js"] as? [String: Any]
        let totalItems = intValue(js?["total_items"]) ?? channels.count
        let perPage = max(1, intValue(js?["max_page_items"]) ?? channels.count)
        let totalPages = min(maxPages, Int(ceil(Double(totalItems) / Double(perPage))))

        if totalPages > 1 {
            for page in 2...totalPages {
                if let next = try? await requestAuthenticated(
                    params: [
                        "type": "itv",
                        "action": "get_ordered_list",
                        "genre": targetGenre,
                        "fav": "0",
                        "sortby": "number",
                        "p": String(page)
                    ],
                    config: config
                ) {
                    channels.append(contentsOf: parseChannelRows(from: next))
                }
            }
        }
        return channels
    }

    public func getAllChannels(config: PortalRequestConfig) async throws -> [StalkerChannel] {
        let key = sessionKey(for: config)
        if let cached = itvChannelsCache[key], Date().timeIntervalSince(cached.timestamp) < 600 {
            return cached.channels
        }
        if let json = try? await requestAuthenticated(params: ["type": "itv", "action": "get_all_channels"], config: config) {
            let channels = parseChannelRows(from: json)
            if !channels.isEmpty {
                itvChannelsCache[key] = (Date(), channels)
                return channels
            }
        }
        let fallback = try await getChannels(config: config, genreId: "all", maxPages: 8)
        itvChannelsCache[key] = (Date(), fallback)
        return fallback
    }

    /// What is on now and next. Portals pad missing data with "No details available".
    public func getShortEPG(config: PortalRequestConfig, channelId: String) async throws -> [StalkerEPGProgram] {
        let json = try await requestAuthenticated(
            params: ["type": "itv", "action": "get_short_epg", "ch_id": channelId, "size": "10"],
            config: config
        )
        let rows = (json["js"] as? [[String: Any]]) ?? []
        return rows.enumerated().compactMap { index, row in
            guard let name = stringValue(row["name"]),
                  ChannelBrandingParser.isMeaningfulInfo(name),
                  name.localizedCaseInsensitiveCompare("No details available") != .orderedSame,
                  let start = doubleValue(row["start_timestamp"]),
                  let stop = doubleValue(row["stop_timestamp"]), stop > start else { return nil }
            return StalkerEPGProgram(
                id: stringValue(row["id"]) ?? "\(channelId)-\(index)",
                chId: channelId,
                name: name,
                descr: stringValue(row["descr"]),
                startTimestamp: start,
                stopTimestamp: stop,
                category: stringValue(row["category"])
            )
        }
    }

    /// Every upload a title search returns, across all its pages.
    public func movieUploads(config: PortalRequestConfig, title: String) async throws -> [StalkerChannel] {
        let rows = try await allRows(
            params: ["type": "vod", "action": "get_ordered_list", "search": title],
            config: config
        )
        var json: [String: Any] = ["js": ["data": rows]]
        json[Self.endpointKey] = sessionCache[sessionKey(for: config)]?.endpoint.absoluteString
        return parseChannelRows(from: json, forceVod: true)
    }

    /// Every playable file of one movie upload.
    public func movieVersions(config: PortalRequestConfig, upload: StalkerChannel) async throws -> [MovieVersion] {
        let json = try await requestAuthenticated(
            params: ["type": "vod", "action": "get_ordered_list", "movie_id": upload.id],
            config: config
        )
        return extractDataArray(from: json).compactMap { row in
            guard let id = stringValue(row["id"]), (stringValue(row["cmd"]) ?? "").contains("file_") else { return nil }
            return MovieVersion(fileID: id, name: stringValue(row["name"]) ?? "Original", upload: upload)
        }
    }

    public func getVodCategories(config: PortalRequestConfig) async throws -> [StalkerGenre] {
        let json = try await requestAuthenticated(params: ["type": "vod", "action": "get_categories"], config: config)
        let rows = (json["js"] as? [[String: Any]]) ?? []
        return deduplicateGenres(rows: rows, allTitle: "All Movies")
    }

    /// Four portal pages (about 56 titles) starting at `firstPage`, and whether more exist.
    public func getVodItems(
        config: PortalRequestConfig,
        categoryId: String = "all",
        firstPage: Int = 1
    ) async throws -> (items: [StalkerChannel], hasMore: Bool) {
        let targetCat = (categoryId == "all" || categoryId.isEmpty) ? "*" : categoryId
        var items: [StalkerChannel] = []
        var pageCount = firstPage
        for page in firstPage..<(firstPage + 4) where page <= pageCount {
            let params = [
                "type": "vod",
                "action": "get_ordered_list",
                "category": targetCat,
                "p": String(page),
                "sortby": "added"
            ]
            let json: [String: Any]
            do {
                json = try await requestAuthenticated(params: params, config: config)
            } catch {
                if page == firstPage { throw error }
                return (items, true)
            }
            let batch = parseChannelRows(from: json, forceVod: true)
            if batch.isEmpty { return (items, false) }
            items.append(contentsOf: batch)
            if page == firstPage {
                pageCount = Self.pageCount(in: json, firstBatch: extractDataArray(from: json).count)
            }
        }
        return (items, firstPage + 4 <= pageCount)
    }

    public func getSeriesCategories(config: PortalRequestConfig) async throws -> [StalkerGenre] {
        if let json = try? await requestAuthenticated(params: ["type": "series", "action": "get_categories"], config: config),
           let rows = json["js"] as? [[String: Any]], !rows.isEmpty {
            return deduplicateGenres(rows: rows, allTitle: "All Series")
        }
        return try await getVodCategories(config: config)
    }

    public func getSeriesItems(
        config: PortalRequestConfig,
        categoryId: String = "all",
        firstPage: Int = 1
    ) async throws -> (items: [StalkerChannel], hasMore: Bool) {
        let targetCat = (categoryId == "all" || categoryId.isEmpty) ? "*" : categoryId
        // Portals with a separate series catalog answer this; many serve series from VOD instead.
        if firstPage == 1, let json = try? await requestAuthenticated(
            params: ["type": "series", "action": "get_ordered_list", "category": targetCat, "p": "1", "sortby": "added"],
            config: config
        ) {
            let rows = parseChannelRows(from: json, forceSeries: true)
            if !rows.isEmpty { return (rows, false) }
        }
        let vod = try await getVodItems(config: config, categoryId: categoryId, firstPage: firstPage)
        return (vod.items.filter(\.isSeries), vod.hasMore)
    }

    public func getSeriesDetails(config: PortalRequestConfig, seriesId: String) async throws -> [StalkerSeriesSeason] {
        let rows = try await allRows(
            params: ["type": "vod", "action": "get_ordered_list", "movie_id": seriesId],
            config: config
        )

        var containers: [(id: String, number: Int)] = []
        var flatEpisodes: [StalkerSeriesEpisode] = []

        for (index, row) in rows.enumerated() {
            let rowId = stringValue(row["id"]) ?? "\(seriesId)-s-\(index + 1)"
            let name = firstString(in: row, keys: ["name", "season_name"]) ?? "Season \(index + 1)"
            let isSeasonContainer = row["season_number"] != nil || row["season_name"] != nil
                || name.localizedCaseInsensitiveContains("season")

            if isSeasonContainer {
                containers.append((rowId, intValue(row["season_number"]) ?? (index + 1)))
            } else {
                flatEpisodes.append(
                    StalkerSeriesEpisode(
                        id: rowId,
                        episodeNumber: firstInt(in: row, keys: ["series_number", "episode_number"]) ?? (index + 1),
                        seasonNumber: intValue(row["season_number"]) ?? 1,
                        name: name,
                        cmd: stringValue(row["cmd"]) ?? "/media/file_\(rowId).mpg",
                        thumbnail: stringValue(row["screenshot_uri"]),
                        durationSeconds: intValue(row["duration"]),
                        ratingImdb: doubleValue(row["rating_imdb"])
                    )
                )
            }
        }

        // Seasons load in parallel: an 11-season show is 20+ page requests.
        var seasons = try await withThrowingTaskGroup(of: StalkerSeriesSeason.self) { group in
            for container in containers {
                group.addTask {
                    try await self.season(
                        seriesId: seriesId,
                        seasonId: container.id,
                        number: container.number,
                        config: config
                    )
                }
            }
            var collected: [StalkerSeriesSeason] = []
            for try await season in group { collected.append(season) }
            return collected
        }

        if seasons.isEmpty && !flatEpisodes.isEmpty {
            let grouped = Dictionary(grouping: flatEpisodes, by: \.seasonNumber)
            seasons = grouped.keys.map { sNum in
                StalkerSeriesSeason(
                    id: "\(seriesId)-season-\(sNum)",
                    seasonNumber: sNum,
                    name: "Season \(sNum)",
                    episodes: (grouped[sNum] ?? []).sorted { $0.episodeNumber < $1.episodeNumber }
                )
            }
        }
        return seasons.sorted { $0.seasonNumber < $1.seasonNumber }
    }

    private func season(
        seriesId: String,
        seasonId: String,
        number: Int,
        config: PortalRequestConfig
    ) async throws -> StalkerSeriesSeason {
        let rows = try await allRows(
            params: ["type": "vod", "action": "get_ordered_list", "movie_id": seriesId, "season_id": seasonId],
            config: config
        )
        let episodes = rows.enumerated().map { index, row in
            StalkerSeriesEpisode(
                id: stringValue(row["id"]) ?? "\(seasonId)-e\(index + 1)",
                episodeNumber: firstInt(in: row, keys: ["series_number", "episode_number"]) ?? (index + 1),
                seasonNumber: number,
                name: Self.cleanEpisodeTitle(stringValue(row["name"])) ?? "Episode \(index + 1)",
                // Episodes often carry no cmd; their id is not a file id. createLink
                // resolves the file from (movie, season, episode).
                cmd: stringValue(row["cmd"]) ?? "",
                thumbnail: stringValue(row["screenshot_uri"]),
                durationSeconds: intValue(row["duration"]),
                ratingImdb: doubleValue(row["rating_imdb"]),
                seasonId: seasonId
            )
        }
        // Portals often list newest first; Play should start at episode 1.
        return StalkerSeriesSeason(
            id: seasonId,
            seasonNumber: number,
            name: "Season \(number)",
            episodes: episodes.sorted { $0.episodeNumber < $1.episodeNumber }
        )
    }

    /// Every row of a paged `get_ordered_list` (portals send 14 at a time). A page that fails
    /// is retried once and then throws, so callers never show a silently partial list.
    private func allRows(params: [String: String], config: PortalRequestConfig) async throws -> [[String: Any]] {
        var rows: [[String: Any]] = []
        var page = 1
        var pageCount = 1
        repeat {
            var pageParams = params
            pageParams["p"] = String(page)
            let json: [String: Any]
            do {
                json = try await requestAuthenticated(params: pageParams, config: config)
            } catch {
                json = try await requestAuthenticated(params: pageParams, config: config)
            }
            let batch = extractDataArray(from: json)
            if batch.isEmpty { break }
            rows.append(contentsOf: batch)
            if page == 1 { pageCount = Self.pageCount(in: json, firstBatch: batch.count) }
            page += 1
        } while page <= min(pageCount, 100)
        return rows
    }

    nonisolated static func pageCount(in json: [String: Any], firstBatch: Int) -> Int {
        let js = json["js"] as? [String: Any]
        let total = (js?["total_items"] as? Int) ?? Int((js?["total_items"] as? String) ?? "") ?? firstBatch
        let perPage = (js?["max_page_items"] as? Int) ?? Int((js?["max_page_items"] as? String) ?? "") ?? firstBatch
        guard perPage > 0 else { return 1 }
        return max(1, (total + perPage - 1) / perPage)
    }

    private func searchLiveChannels(config: PortalRequestConfig, query q: String) async -> [StalkerChannel] {
        if let itv = try? await requestAuthenticated(
            params: ["type": "itv", "action": "get_ordered_list", "genre": "*", "search": q, "p": "1"],
            config: config
        ) {
            let rows = parseChannelRows(from: itv)
            let matched = rows.filter {
                $0.name.localizedCaseInsensitiveContains(q) || ($0.number?.contains(q) ?? false)
            }
            if !matched.isEmpty {
                return matched
            }
        }
        let all = (try? await getAllChannels(config: config)) ?? []
        return all.filter {
            $0.name.localizedCaseInsensitiveContains(q) || ($0.number?.contains(q) ?? false)
        }
    }

    private func searchVodChannels(config: PortalRequestConfig, query q: String) async -> [StalkerChannel] {
        guard let vod = try? await requestAuthenticated(
            params: ["type": "vod", "action": "get_ordered_list", "search": q, "p": "1"],
            config: config
        ) else { return [] }
        return parseChannelRows(from: vod, forceVod: true)
    }

    private func searchSeriesChannels(config: PortalRequestConfig, query q: String) async -> [StalkerChannel] {
        guard let series = try? await requestAuthenticated(
            params: ["type": "series", "action": "get_ordered_list", "search": q, "p": "1"],
            config: config
        ) else { return [] }
        return parseChannelRows(from: series, forceSeries: true)
    }

    public func searchCatalog(config: PortalRequestConfig, query: String, mediaType: MediaType? = nil) async throws -> [StalkerChannel] {
        let q = query.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !q.isEmpty else { return [] }

        async let liveTask: [StalkerChannel] = (mediaType == nil || mediaType == .live)
            ? searchLiveChannels(config: config, query: q)
            : []
        async let vodTask: [StalkerChannel] = (mediaType == nil || mediaType == .vod)
            ? searchVodChannels(config: config, query: q)
            : []
        async let seriesTask: [StalkerChannel] = (mediaType == nil || mediaType == .series)
            ? searchSeriesChannels(config: config, query: q)
            : []

        let results = await (liveTask + vodTask + seriesTask)
        var seen = Set<String>()
        return Array(results.filter { seen.insert($0.id).inserted }.prefix(150))
    }

    public func createLink(
        config: PortalRequestConfig,
        cmd: String,
        isVod: Bool = false,
        movieId: String? = nil,
        seasonId: String? = nil,
        episodeId: String? = nil
    ) async throws -> URL {
        var cleanCmd = cmd.trimmingCharacters(in: .whitespacesAndNewlines)
        for prefix in ["ffmpeg ", "auto "] {
            if cleanCmd.lowercased().hasPrefix(prefix) {
                cleanCmd = String(cleanCmd.dropFirst(prefix.count)).trimmingCharacters(in: .whitespacesAndNewlines)
            }
        }

        if cleanCmd.lowercased().hasPrefix("http://") || cleanCmd.lowercased().hasPrefix("https://"),
           let direct = URL(string: cleanCmd) {
            delegate.allowHost(direct.host)
            return direct
        }

        var candidateCmds = cleanCmd.isEmpty ? [] : [cleanCmd, "auto \(cleanCmd)"]
        // A command that already names a file is a choice; don't swap it for the first file.
        if isVod, !cleanCmd.hasPrefix("/media/file_"), let movieId, !movieId.isEmpty {
            var fileParams: [String: String] = ["type": "vod", "action": "get_ordered_list", "movie_id": movieId]
            if let seasonId { fileParams["season_id"] = seasonId }
            if let episodeId { fileParams["episode_id"] = episodeId }
            if let filesJson = try? await requestAuthenticated(params: fileParams, config: config) {
                // Without a season the portal answers with season/episode containers, whose ids
                // are not file ids. Only accept real file rows.
                let isContainer: ([String: Any]) -> Bool = { row in
                    ["is_season", "is_episode"].contains { key in
                        (row[key] as? Bool) == true || (row[key] as? Int) == 1 || (row[key] as? String) == "1"
                    }
                }
                if let firstFile = extractDataArray(from: filesJson).first(where: { !isContainer($0) }),
                   let fileId = stringValue(firstFile["id"]) {
                    candidateCmds.insert("/media/file_\(fileId).mpg", at: 0)
                }
            }
        }

        let engines = isVod ? ["vod", "itv", "stb"] : ["itv", "vod", "stb"]
        for engine in engines {
            for candidate in candidateCmds {
                guard let json = try? await requestAuthenticated(
                    params: ["type": engine, "action": "create_link", "cmd": candidate],
                    config: config
                ) else { continue }

                var rawCmd: String?
                if let js = json["js"] as? [String: Any] {
                    rawCmd = firstString(in: js, keys: ["cmd", "url"])
                } else if let jsStr = json["js"] as? String {
                    rawCmd = jsStr
                } else if let jsArr = json["js"] as? [[String: Any]], let first = jsArr.first {
                    rawCmd = firstString(in: first, keys: ["cmd", "url"])
                } else {
                    rawCmd = firstString(in: json, keys: ["cmd", "url"])
                }

                if let rawCmd {
                    var stripped = rawCmd.trimmingCharacters(in: .whitespacesAndNewlines)
                    for prefix in ["ffmpeg ", "auto "] {
                        if stripped.lowercased().hasPrefix(prefix) {
                            stripped = String(stripped.dropFirst(prefix.count)).trimmingCharacters(in: .whitespacesAndNewlines)
                        }
                    }
                    if let url = URL(string: stripped), url.scheme?.hasPrefix("http") == true {
                        delegate.allowHost(url.host)
                        return url
                    }
                }
            }
        }

        throw StalkerError.notFound("Unable to resolve playable stream URL.")
    }

    // MARK: - Helpers

    private func deduplicateGenres(rows: [[String: Any]], allTitle: String) -> [StalkerGenre] {
        var seen = Set<String>()
        var result: [StalkerGenre] = [StalkerGenre(id: "all", title: allTitle, alias: "all")]
        seen.insert("all")
        seen.insert(allTitle.lowercased())

        for row in rows {
            guard let id = stringValue(row["id"]), !id.isEmpty, id != "*" else { continue }
            let title = (firstString(in: row, keys: ["title", "name"]) ?? "Category \(id)").trimmingCharacters(in: .whitespaces)
            let key = title.lowercased()
            guard !seen.contains(id) && !seen.contains(key) else { continue }
            seen.insert(id)
            seen.insert(key)
            result.append(StalkerGenre(id: id, title: title, alias: stringValue(row["alias"])))
        }
        return result
    }

    private nonisolated func extractDataArray(from json: [String: Any]) -> [[String: Any]] {
        if let js = json["js"] as? [String: Any], let data = js["data"] as? [[String: Any]] {
            return data
        }
        if let jsArray = json["js"] as? [[String: Any]] {
            return jsArray
        }
        return []
    }

    private nonisolated func parseChannelRows(from json: [String: Any], forceVod: Bool = false, forceSeries: Bool = false) -> [StalkerChannel] {
        let rows = extractDataArray(from: json)
        let endpoint = (json[Self.endpointKey] as? String).flatMap(URL.init(string:))
        return rows.compactMap { row in
            guard let id = stringValue(row["id"]), !id.isEmpty else { return nil }
            let name = stringValue(row["name"]) ?? "Channel \(id)"
            let cmd = stringValue(row["cmd"]) ?? ""
            let isSeriesFlag = forceSeries
                || (intValue(row["is_series"]) == 1)
                || (intValue(row["is_season"]) == 1)
                || (row["series"] as? [Any])?.isEmpty == false
                || name.range(of: #"(Season\s+\d+|S\d{1,2}E\d{1,2})"#, options: [.regularExpression, .caseInsensitive]) != nil

            let genreId = stringValue(row["tv_genre_id"]) ?? stringValue(row["category_id"]) ?? (forceVod ? "vod" : nil)
            return StalkerChannel(
                id: id,
                name: name,
                number: stringValue(row["number"]),
                logo: Self.artworkURL(firstString(in: row, keys: ["logo", "screenshot_uri"]), endpoint: endpoint),
                cmd: cmd,
                tvGenreId: genreId,
                hd: intValue(row["hd"]) == 1 || name.localizedCaseInsensitiveContains("4K") || name.localizedCaseInsensitiveContains("HD"),
                curPlaying: stringValue(row["cur_playing"]),
                epg: [],
                isSeries: isSeriesFlag,
                year: stringValue(row["year"]),
                description: firstString(in: row, keys: ["description", "descr"]),
                ratingImdb: stringValue(row["rating_imdb"]),
                genresStr: stringValue(row["genres_str"])
            )
        }
    }

    private nonisolated func firstString(in dict: [String: Any], keys: [String]) -> String? {
        for key in keys {
            if let s = stringValue(dict[key]), !s.isEmpty {
                return s
            }
        }
        return nil
    }

    private nonisolated func firstInt(in dict: [String: Any], keys: [String]) -> Int? {
        for key in keys {
            if let i = intValue(dict[key]) {
                return i
            }
        }
        return nil
    }

    private nonisolated func stringValue(_ value: Any?) -> String? {
        if let str = value as? String { return str }
        if let num = value as? NSNumber { return num.stringValue }
        return nil
    }

    private nonisolated func intValue(_ value: Any?) -> Int? {
        if let i = value as? Int { return i }
        if let s = value as? String { return Int(s) }
        if let d = value as? Double { return Int(d) }
        return nil
    }

    private nonisolated func doubleValue(_ value: Any?) -> Double? {
        if let d = value as? Double { return d }
        if let i = value as? Int { return Double(i) }
        if let s = value as? String { return Double(s) }
        return nil
    }
}
