import AVFoundation
import STBXCore

/// A player item that talks to the portal's media server directly, identifying as the set-top
/// box the portal authorised. (Streams used to be relayed through an in-app HTTP server, which
/// broke HLS series, re-copied every byte of video and kept the phone warm.)
public enum PortalStream {
    @MainActor
    public static func item(url: URL, macAddress: String, identified: Bool = true) -> AVPlayerItem {
        guard identified else { return AVPlayerItem(url: url) }
        var options: [String: Any] = [AVURLAssetHTTPUserAgentKey: StalkerCrypto.magUserAgent]
        if let host = url.host(),
           let cookie = HTTPCookie(properties: [.domain: host, .path: "/", .name: "mac", .value: macAddress]) {
            options[AVURLAssetHTTPCookiesKey] = [cookie]
        }
        return AVPlayerItem(asset: AVURLAsset(url: url, options: options))
    }

    /// The URL to actually play. Live streams with misordered video setup go through the bridge.
    public static func prepared(live url: URL) async -> URL {
        guard await AudioBridge.shared.isMisordered(url),
              let repaired = try? await AudioBridge.shared.playlist(for: url) else { return url }
        return repaired
    }

    /// What to tell the viewer when a stream fails.
    public static func explain(_ error: Error?) -> String {
        let underlying = (error as NSError?)?.userInfo[NSUnderlyingErrorKey] as? NSError
        // 'fmt?': AVFoundation can't decode it, and converting the audio didn't help.
        if (error as NSError?)?.code == 1_718_449_215 {
            return "iPhone can't play this video's format. Try another version of this title if there is one."
        }
        // -12660 is CoreMedia's HTTP 403.
        if (error as NSError?)?.code == NSURLErrorNoPermissionsToReadFile || underlying?.code == -12660 {
            return "Your provider refused this stream. Turn off iCloud Private Relay and “Limit IP Address Tracking” for this network, then try again. It can also mean another device is using your account."
        }
        return error?.localizedDescription ?? "This stream couldn't be played."
    }

    /// Follows the stream the way the player does and records what the server really sent at
    /// each step. Shown with the error and appended to `Documents/playback.log`.
    public static func diagnose(_ url: URL, error: Error?) async -> String {
        var steps: [String] = []
        var next: URL? = url
        for name in ["playlist", "video list", "video"] {
            guard let current = next else { break }
            var request = URLRequest(url: current, timeoutInterval: 12)
            request.setValue(StalkerCrypto.magUserAgent, forHTTPHeaderField: "User-Agent")
            do {
                let (bytes, response) = try await URLSession.shared.bytes(for: request)
                var head: [UInt8] = []
                for try await byte in bytes {
                    head.append(byte)
                    if head.count >= 2048 { break }
                }
                let http = response as? HTTPURLResponse
                let text = String(decoding: head, as: UTF8.self)
                let isPlaylist = text.hasPrefix("#EXTM3U")
                let type = isPlaylist ? "playlist" : (http?.mimeType ?? "unknown")
                steps.append("\(name) \(http?.statusCode ?? 0) \(type)")
                next = isPlaylist
                    ? text.split(whereSeparator: \.isNewline).first { !$0.hasPrefix("#") }
                        .flatMap { URL(string: String($0), relativeTo: http?.url ?? current) }
                    : nil
            } catch {
                steps.append("\(name): \(error.localizedDescription)")
                break
            }
        }
        let code = (error as NSError?).map { "\($0.domain) \($0.code)" } ?? "unknown"
        let report = "\(Date().ISO8601Format()) host=\(url.host() ?? "?") error=\(code) | \(steps.joined(separator: " > "))"
        log(report)
        return "Server check: \(steps.joined(separator: ", "))"
    }

    private static func log(_ line: String) {
        let file = URL.documentsDirectory.appending(path: "playback.log")
        let previous = (try? String(contentsOf: file, encoding: .utf8)) ?? ""
        let lines = (previous.split(separator: "\n").suffix(40).map(String.init) + [line]).joined(separator: "\n")
        try? lines.write(to: file, atomically: true, encoding: .utf8)
    }
}
