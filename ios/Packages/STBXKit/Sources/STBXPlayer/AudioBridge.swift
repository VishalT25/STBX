import Foundation
import Network
import STBXCore

/// Serves a stream to Apple's player with its faults fixed on the fly, for streams it would
/// otherwise reject, freeze on or play without a picture: MPEG audio is converted, misordered
/// H.264 setup is put right, and HEVC in transport streams is rewrapped as fragmented MP4.
/// Apple's player only takes HLS over HTTP, so this is a small server behind a random path,
/// started the first time it is needed. It answers only this device, except during AirPlay,
/// when the Apple TV fetches the video itself.
actor AudioBridge {
    static let shared = AudioBridge()

    private struct Stream {
        var video: URL
        /// The master's subtitle lines and variant line, kept so embedded subtitles survive.
        var master: [String]?
        /// Set for HEVC, which is served as fragmented MP4.
        var initialization: Data?
        var segments: [Int: URL] = [:]
        var converter = MPEGAudioConverter()
        var last: (index: Int, data: Data)?
    }

    private let token = UUID().uuidString
    private var listener: NWListener?
    private var port: UInt16 = 0
    private var sharesOnNetwork = false
    /// Keyed by the id in the path. More than one, so a preview can't take over a paused movie.
    private var streams: [String: Stream] = [:]
    private var order: [String] = []

    /// The URL to play: a local one if the stream needs fixing, otherwise `url` itself.
    func prepared(_ url: URL) async -> URL {
        guard let source = try? await Self.source(url),
              let head = try? await Self.head(of: source) else { return url }
        guard HEVCRepackager.isHEVC(head) || AccessUnitRepair.needsRepair(head) else { return url }
        return (try? await serve(source, head: head)) ?? url
    }

    /// A local playlist mirroring `url`, whether or not it looks like it needs one.
    func playlist(for url: URL) async throws -> URL {
        let source = try await Self.source(url)
        return try await serve(source, head: try await Self.head(of: source))
    }

    private func serve(_ source: Source, head: Data) async throws -> URL {
        var stream = Stream(video: source.video, master: source.master)
        if HEVCRepackager.isHEVC(head) {
            // The setup record needs the first picture and some sound: read further in.
            var converter = MPEGAudioConverter()
            let longer = try await Self.fetch(source.segment, first: 2 << 20).0
            guard let output = HEVCRepackager.repackage(converter.convert(longer), sequence: 1) else {
                throw URLError(.cannotDecodeContentData)
            }
            stream.initialization = output.initialization
        }
        try await start()
        let id = UUID().uuidString
        streams[id] = stream
        order.append(id)
        if order.count > 3 { streams[order.removeFirst()] = nil }
        let entry = source.master == nil ? "video.m3u8" : "master.m3u8"
        return URL(string: "http://127.0.0.1:\(port)/\(token)/\(id)/\(entry)")!
    }

    /// The address to play a local `url` at: this device's network address while AirPlaying,
    /// so the Apple TV can reach it, and loopback otherwise.
    func address(of url: URL, forAirPlay: Bool) -> URL {
        let host = forAirPlay ? Self.wifiAddress() : nil
        sharesOnNetwork = host != nil
        var parts = URLComponents(url: url, resolvingAgainstBaseURL: false)
        parts?.host = host ?? "127.0.0.1"
        return parts?.url ?? url
    }

    private static func wifiAddress() -> String? {
        var list: UnsafeMutablePointer<ifaddrs>?
        guard getifaddrs(&list) == 0 else { return nil }
        defer { freeifaddrs(list) }
        for interface in sequence(first: list, next: { $0?.pointee.ifa_next }) {
            guard let entry = interface?.pointee, let address = entry.ifa_addr,
                  address.pointee.sa_family == UInt8(AF_INET), String(cString: entry.ifa_name) == "en0" else { continue }
            var name = [CChar](repeating: 0, count: Int(NI_MAXHOST))
            guard getnameinfo(address, socklen_t(address.pointee.sa_len), &name, socklen_t(name.count),
                              nil, 0, NI_NUMERICHOST) == 0 else { continue }
            return String(decoding: name.prefix { $0 != 0 }.map { UInt8(bitPattern: $0) }, as: UTF8.self)
        }
        return nil
    }

    // MARK: - Upstream

    private struct Source {
        var video: URL
        var master: [String]?
        var segment: URL
    }

    private static func fetch(_ url: URL, first bytes: Int? = nil) async throws -> (Data, URL) {
        var request = URLRequest(url: url, timeoutInterval: bytes == nil ? 20 : 8)
        request.setValue(StalkerCrypto.magUserAgent, forHTTPHeaderField: "User-Agent")
        if let bytes { request.setValue("bytes=0-\(bytes - 1)", forHTTPHeaderField: "Range") }
        let (data, response) = try await URLSession.shared.data(for: request)
        guard let status = (response as? HTTPURLResponse)?.statusCode, status == 200 || status == 206 else {
            throw URLError(.badServerResponse)
        }
        return (data, response.url ?? url)
    }

    private static func lines(_ data: Data) -> [String] {
        String(decoding: data, as: UTF8.self).split(whereSeparator: \.isNewline).map(String.init)
    }

    /// Follows a master playlist to its first rendition.
    private static func source(_ url: URL) async throws -> Source {
        var (data, final) = try await fetch(url)
        var text = lines(data)
        var master: [String]?
        if let variant = text.firstIndex(where: { $0.hasPrefix("#EXT-X-STREAM-INF") }) {
            guard let line = text[variant...].first(where: { !$0.hasPrefix("#") }),
                  let next = URL(string: line, relativeTo: final) else { throw URLError(.cannotParseResponse) }
            let subtitles = text.filter { $0.hasPrefix("#EXT-X-MEDIA:") && $0.contains("TYPE=SUBTITLES") }
            if !subtitles.isEmpty {
                master = subtitles.map { absolute($0, relativeTo: final) } + [text[variant]]
            }
            (data, final) = try await fetch(next.absoluteURL)
            text = lines(data)
        }
        // Look at where playback starts: a movie's first segment (its last can be silent
        // credits), a live window's newest. Already fragmented MP4 needs nothing from here.
        let segments = text.filter { !$0.hasPrefix("#") }
        let complete = text.contains { $0 == "#EXT-X-ENDLIST" || $0 == "#EXT-X-PLAYLIST-TYPE:VOD" }
        guard !text.contains(where: { $0.hasPrefix("#EXT-X-MAP") }),
              let line = complete ? segments.first : segments.last,
              let segment = URL(string: line, relativeTo: final) else { throw URLError(.cannotParseResponse) }
        return Source(video: final, master: master, segment: segment.absoluteURL)
    }

    /// Enough of a segment to tell what is in it.
    private static func head(of source: Source) async throws -> Data {
        try await fetch(source.segment, first: 1 << 18).0
    }

    private static func absolute(_ line: String, relativeTo base: URL) -> String {
        guard let start = line.range(of: "URI=\""),
              let end = line[start.upperBound...].firstIndex(of: "\""),
              let url = URL(string: String(line[start.upperBound ..< end]), relativeTo: base) else { return line }
        return line.replacingCharacters(in: start.upperBound ..< end, with: url.absoluteString)
    }

    // MARK: - Responses

    /// The upstream playlist with every segment pointed back here. Re-read on each request,
    /// so a live window keeps moving.
    private func videoPlaylist(_ id: String) async throws -> Data {
        guard let upstream = streams[id]?.video else { throw URLError(.resourceUnavailable) }
        let (data, final) = try await Self.fetch(upstream)
        let fragmented = streams[id]?.initialization != nil
        var sequence = 0
        var output: [String] = []
        for line in Self.lines(data) {
            if line.hasPrefix("#EXT-X-MEDIA-SEQUENCE:") {
                sequence = Int(line.drop { $0 != ":" }.dropFirst()) ?? 0
            }
            if fragmented, line.hasPrefix("#EXT-X-VERSION") { continue }
            if line.hasPrefix("#") {
                output.append(line)
                if fragmented, line == "#EXTM3U" {
                    output += ["#EXT-X-VERSION:7", "#EXT-X-MAP:URI=\"init.mp4\""]
                }
            } else if let url = URL(string: line, relativeTo: final) {
                streams[id]?.segments[sequence] = url.absoluteURL
                output.append("\(sequence).\(fragmented ? "m4s" : "ts")")
                sequence += 1
            }
        }
        return Data(output.joined(separator: "\n").utf8)
    }

    private func segment(_ index: Int, of id: String) async throws -> Data {
        // The player may ask twice; converting twice would disturb the running audio clock.
        if let last = streams[id]?.last, last.index == index { return last.data }
        guard let url = streams[id]?.segments[index] else { throw URLError(.resourceUnavailable) }
        let (data, _) = try await Self.fetch(url)
        guard var stream = streams[id] else { throw URLError(.resourceUnavailable) }
        var result = stream.converter.convert(AccessUnitRepair.repair(data))
        if stream.initialization != nil {
            guard let output = HEVCRepackager.repackage(result, sequence: index + 1) else {
                throw URLError(.cannotDecodeContentData)
            }
            result = output.fragment
        }
        stream.last = (index, result)
        streams[id] = stream
        return result
    }

    private func body(for id: String, name: String) async -> (Data, type: String)? {
        guard let stream = streams[id] else { return nil }
        let playlist = "application/vnd.apple.mpegurl"
        switch name {
        case "master.m3u8":
            let text = ["#EXTM3U"] + (stream.master ?? []) + ["video.m3u8"]
            return (Data(text.joined(separator: "\n").utf8), playlist)
        case "video.m3u8":
            return (try? await videoPlaylist(id)).map { ($0, playlist) }
        case "init.mp4":
            return stream.initialization.map { ($0, "video/mp4") }
        default:
            guard let index = name.split(separator: ".").first.flatMap({ Int($0) }),
                  let data = try? await segment(index, of: id) else { return nil }
            return (data, stream.initialization == nil ? "video/mp2t" : "video/mp4")
        }
    }

    // MARK: - Server

    private func start() async throws {
        if listener?.state == .ready { return }
        let parameters = NWParameters.tcp
        let listener = try NWListener(using: parameters)
        listener.newConnectionHandler = { connection in
            connection.start(queue: .global(qos: .userInitiated))
            connection.receive(minimumIncompleteLength: 1, maximumLength: 8192) { data, _, _, _ in
                let request = String(decoding: data ?? Data(), as: UTF8.self)
                Task { await AudioBridge.shared.respond(to: request, on: connection) }
            }
        }
        port = try await withCheckedThrowingContinuation { continuation in
            listener.stateUpdateHandler = { [weak listener] state in
                switch state {
                case .ready:
                    listener?.stateUpdateHandler = nil
                    continuation.resume(returning: listener?.port?.rawValue ?? 0)
                case .failed(let error):
                    listener?.stateUpdateHandler = nil
                    continuation.resume(throwing: error)
                default:
                    break
                }
            }
            listener.start(queue: .global(qos: .userInitiated))
        }
        self.listener = listener
    }

    private static func isThisDevice(_ peer: NWEndpoint) -> Bool {
        guard case .hostPort(let host, _) = peer else { return false }
        switch host {
        case .ipv4(let address): return address.isLoopback
        case .ipv6(let address): return address.isLoopback
        default: return false
        }
    }

    private func respond(to request: String, on connection: NWConnection) async {
        let path = request.split(separator: " ").dropFirst().first?.split(separator: "/").map(String.init) ?? []
        let allowed = sharesOnNetwork || Self.isThisDevice(connection.endpoint)
        let found = allowed && path.count == 3 && path[0] == token ? await body(for: path[1], name: path[2]) : nil
        let head = "HTTP/1.1 \(found == nil ? "404 Not Found" : "200 OK")\r\n"
            + "Content-Type: \(found?.type ?? "text/plain")\r\n"
            + "Content-Length: \(found?.0.count ?? 0)\r\nConnection: close\r\n\r\n"
        connection.send(content: Data(head.utf8), completion: .idempotent)
        connection.send(content: found?.0 ?? Data(), completion: .contentProcessed { _ in connection.cancel() })
    }
}
