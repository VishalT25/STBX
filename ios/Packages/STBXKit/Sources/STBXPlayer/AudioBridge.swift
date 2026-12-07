import Foundation
import Network
import STBXCore

/// Serves a stream to Apple's player with its faults fixed on the fly (MPEG audio converted,
/// misordered H.264 setup put right), for streams it would otherwise reject or freeze on. Apple's player only takes HLS segments over HTTP, so this is a loopback
/// server: `127.0.0.1` only, behind a random path, started the first time it is needed.
actor AudioBridge {
    static let shared = AudioBridge()

    private let token = UUID().uuidString
    private var listener: NWListener?
    private var port: UInt16 = 0
    private var upstream: URL?
    private var segments: [Int: URL] = [:]
    private var converter = MPEGAudioConverter()
    private var last: (index: Int, data: Data)?

    /// A local playlist mirroring `url`.
    func playlist(for url: URL) async throws -> URL {
        let (text, media) = try await Self.mediaPlaylist(url)
        guard text.contains("#EXTINF") else { throw URLError(.cannotParseResponse) }
        upstream = media
        segments = [:]
        converter = MPEGAudioConverter()
        last = nil
        try await start()
        return URL(string: "http://127.0.0.1:\(port)/\(token)/\(UUID().uuidString).m3u8")!
    }

    private static func fetch(_ url: URL) async throws -> (Data, URL) {
        var request = URLRequest(url: url, timeoutInterval: 20)
        request.setValue(StalkerCrypto.magUserAgent, forHTTPHeaderField: "User-Agent")
        let (data, response) = try await URLSession.shared.data(for: request)
        guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
        return (data, response.url ?? url)
    }

    /// Follows a master playlist to its first rendition.
    private static func mediaPlaylist(_ url: URL) async throws -> (String, URL) {
        let (data, final) = try await fetch(url)
        let text = String(decoding: data, as: UTF8.self)
        guard text.contains("#EXT-X-STREAM-INF"),
              let line = text.split(whereSeparator: \.isNewline).first(where: { !$0.hasPrefix("#") }),
              let next = URL(string: String(line), relativeTo: final) else { return (text, final) }
        let (inner, innerURL) = try await fetch(next.absoluteURL)
        return (String(decoding: inner, as: UTF8.self), innerURL)
    }

    /// The upstream playlist with every segment pointed back here. Re-read on each request,
    /// so a live window keeps moving.
    private func localPlaylist() async throws -> Data {
        guard let upstream else { throw URLError(.resourceUnavailable) }
        let (data, final) = try await Self.fetch(upstream)
        var sequence = 0
        let lines = String(decoding: data, as: UTF8.self).split(whereSeparator: \.isNewline).map { line -> String in
            if line.hasPrefix("#EXT-X-MEDIA-SEQUENCE:") {
                sequence = Int(line.drop { $0 != ":" }.dropFirst()) ?? 0
            }
            guard !line.hasPrefix("#"), let url = URL(string: String(line), relativeTo: final) else { return String(line) }
            segments[sequence] = url.absoluteURL
            defer { sequence += 1 }
            return "\(sequence).ts"
        }
        return Data(lines.joined(separator: "\n").utf8)
    }

    /// Whether the newest segment starts with the misordering `AccessUnitRepair` fixes.
    func isMisordered(_ url: URL) async -> Bool {
        guard let (text, media) = try? await Self.mediaPlaylist(url),
              let line = text.split(whereSeparator: \.isNewline).last(where: { !$0.hasPrefix("#") }),
              let segment = URL(string: String(line), relativeTo: media) else { return false }
        var request = URLRequest(url: segment.absoluteURL, timeoutInterval: 6)
        request.setValue(StalkerCrypto.magUserAgent, forHTTPHeaderField: "User-Agent")
        request.setValue("bytes=0-131071", forHTTPHeaderField: "Range")
        guard let (data, _) = try? await URLSession.shared.data(for: request) else { return false }
        return AccessUnitRepair.needsRepair(data)
    }

    private func segment(_ index: Int) async throws -> Data {
        // The player may ask twice; converting twice would disturb the running audio clock.
        if let last, last.index == index { return last.data }
        guard let url = segments[index] else { throw URLError(.resourceUnavailable) }
        let (data, _) = try await Self.fetch(url)
        let converted = converter.convert(AccessUnitRepair.repair(data))
        last = (index, converted)
        return converted
    }

    // MARK: - Server

    private func start() async throws {
        if listener?.state == .ready { return }
        let parameters = NWParameters.tcp
        parameters.requiredInterfaceType = .loopback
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

    private func respond(to request: String, on connection: NWConnection) async {
        let path = request.split(separator: " ").dropFirst().first.map(String.init) ?? ""
        let name = path.split(separator: "/").last.map(String.init) ?? ""
        var body: Data?
        var type = "application/vnd.apple.mpegurl"
        if path.hasPrefix("/\(token)/") {
            if name.hasSuffix(".m3u8") {
                body = try? await localPlaylist()
            } else if let index = Int(name.dropLast(3)) {
                body = try? await segment(index)
                type = "video/mp2t"
            }
        }
        let head = "HTTP/1.1 \(body == nil ? "404 Not Found" : "200 OK")\r\nContent-Type: \(type)\r\n"
            + "Content-Length: \(body?.count ?? 0)\r\nConnection: close\r\n\r\n"
        connection.send(content: Data(head.utf8), completion: .idempotent)
        connection.send(content: body ?? Data(), completion: .contentProcessed { _ in connection.cancel() })
    }
}
