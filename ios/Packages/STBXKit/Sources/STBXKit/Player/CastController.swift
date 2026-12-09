import Foundation
import Network
import Observation

struct CastDevice: Identifiable, Hashable {
    let name: String
    let endpoint: NWEndpoint
    var id: String { name }
}

/// What to put on the TV.
struct CastMedia: Equatable {
    let url: URL
    let title: String
    let isLive: Bool
    var startAt: Double = 0

    var contentType: String {
        switch url.pathExtension.lowercased() {
        case "mp4", "m4v": "video/mp4"
        case "ts": "video/mp2t"
        default: "application/x-mpegURL"
        }
    }
}

struct CastStatus: Equatable {
    var isPlaying = false
    var isBuffering = true
    var time: Double = 0
    var duration: Double = 0
}

/// Finds Chromecasts and drives Google's stock media receiver on one. The TV fetches the
/// video itself, so the phone is only a remote.
@MainActor
@Observable
final class CastController {
    private static let receiverApp = "CC1AD845"

    private(set) var devices: [CastDevice] = []
    /// Non-nil while casting, or connecting to cast.
    private(set) var device: CastDevice?
    private(set) var status = CastStatus()
    private(set) var failure: String?
    @ObservationIgnored var onStatus: ((CastStatus) -> Void)?
    /// Casting ended from the other side; true if it never managed to play.
    @ObservationIgnored var onEnd: ((_ failed: Bool) -> Void)?

    @ObservationIgnored private var browser: NWBrowser?
    @ObservationIgnored private var connection: NWConnection?
    @ObservationIgnored private var heartbeat: Task<Void, Never>?
    @ObservationIgnored private var pending: CastMedia?
    /// The receiver app's address and session, once it is running.
    @ObservationIgnored private var app: (transport: String, session: String)?
    @ObservationIgnored private var mediaSession: Int?
    @ObservationIgnored private var requestID = 0

    /// Looks for devices. The first call is when iOS asks for local network access, so this
    /// waits until someone is watching something.
    func discover() {
        guard browser == nil else { return }
        let browser = NWBrowser(for: .bonjourWithTXTRecord(type: "_googlecast._tcp", domain: nil), using: .tcp)
        browser.browseResultsChangedHandler = { [weak self] results, _ in
            let devices = results.map { result -> CastDevice in
                var name = "Chromecast"
                if case .bonjour(let record) = result.metadata, let friendly = record["fn"] {
                    name = friendly
                } else if case .service(let service, _, _, _) = result.endpoint {
                    name = service
                }
                return CastDevice(name: name, endpoint: result.endpoint)
            }
            Task { @MainActor in self?.devices = devices.sorted { $0.name < $1.name } }
        }
        browser.start(queue: .main)
        self.browser = browser
    }

    func start(on device: CastDevice, playing media: CastMedia) {
        disconnect()
        self.device = device
        failure = nil
        pending = media
        connect(to: device)
    }

    /// Swaps what's on the TV.
    func load(_ media: CastMedia) {
        pending = media
        status = CastStatus(time: media.startAt)
        mediaSession = nil
        if app == nil { launch() } else { sendLoad() }
    }

    func setPlaying(_ playing: Bool) {
        sendMedia(["type": playing ? "PLAY" : "PAUSE"])
    }

    func seek(to seconds: Double) {
        status.time = max(0, seconds)
        sendMedia(["type": "SEEK", "currentTime": max(0, seconds)])
    }

    /// Ends playback on the TV.
    func stop() {
        if let app {
            send(["type": "STOP", "sessionId": app.session], on: .receiver)
        }
        disconnect()
    }

    /// Called when the app comes back: iOS drops the connection while suspended, but the TV
    /// plays on, so pick the same session up again.
    func reconnectIfNeeded() {
        guard let device, connection?.state != .ready else { return }
        connection?.cancel()
        app = nil
        connect(to: device)
    }

    /// Scanning costs battery, so it ends with the player unless a TV is in use.
    func stopDiscovering() {
        guard device == nil else { return }
        browser?.cancel()
        browser = nil
        devices = []
    }

    private func disconnect() {
        heartbeat?.cancel()
        let closing = connection
        // Lets a final STOP leave first.
        closing?.send(content: nil, isComplete: true, completion: .contentProcessed { _ in closing?.cancel() })
        connection = nil
        device = nil
        pending = nil
        app = nil
        mediaSession = nil
        status = CastStatus()
    }

    /// Chromecasts present a certificate from Google's device authority, which the system
    /// store doesn't hold. Accepted for this local connection only; no secrets cross it beyond
    /// the stream address. Nonisolated because the check is called off the main thread.
    private nonisolated static func parameters() -> NWParameters {
        let tls = NWProtocolTLS.Options()
        sec_protocol_options_set_verify_block(tls.securityProtocolOptions, { _, _, done in done(true) }, .global())
        return NWParameters(tls: tls)
    }

    private func connect(to device: CastDevice) {
        let connection = NWConnection(to: device.endpoint, using: Self.parameters())
        connection.stateUpdateHandler = { [weak self, weak connection] state in
            Task { @MainActor in
                guard let self, let connection, connection === self.connection else { return }
                switch state {
                case .ready: self.opened()
                case .failed, .waiting: self.end(failure: "Couldn't reach \(device.name).")
                default: break
                }
            }
        }
        self.connection = connection
        connection.start(queue: .main)
        receive(on: connection)
    }

    private func end(failure message: String? = nil) {
        disconnect()
        failure = message
        onEnd?(message != nil)
    }

    private func opened() {
        send(["type": "CONNECT"], on: .connection)
        if pending == nil { send(["type": "GET_STATUS"], on: .receiver) } else { launch() }
        heartbeat?.cancel()
        heartbeat = Task {
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(5))
                guard !Task.isCancelled else { return }
                send(["type": "PING"], on: .heartbeat)
                // Position only arrives when asked for.
                if mediaSession != nil { sendMedia(["type": "GET_STATUS"]) }
            }
        }
    }

    private func launch() {
        send(["type": "LAUNCH", "appId": Self.receiverApp], on: .receiver)
    }

    private func sendLoad() {
        guard let media = pending else { return }
        pending = nil
        var message: [String: Any] = [
            "type": "LOAD",
            "autoplay": true,
            "media": [
                "contentId": media.url.absoluteString,
                "contentType": media.contentType,
                "streamType": media.isLive ? "LIVE" : "BUFFERED",
                "metadata": ["metadataType": 0, "title": media.title]
            ] as [String: Any]
        ]
        if !media.isLive { message["currentTime"] = media.startAt }
        send(message, on: .media, to: app?.transport)
    }

    private func sendMedia(_ message: [String: Any]) {
        guard let mediaSession, let app else { return }
        send(message.merging(["mediaSessionId": mediaSession]) { $1 }, on: .media, to: app.transport)
    }

    private func send(_ message: [String: Any], on channel: CastMessage.Channel, to destination: String? = nil) {
        requestID += 1
        let body = message.merging(["requestId": requestID]) { $1 }
        guard let data = try? JSONSerialization.data(withJSONObject: body),
              let payload = String(bytes: data, encoding: .utf8) else { return }
        let envelope = CastMessage(destination: destination ?? "receiver-0", channel: channel.rawValue, payload: payload)
        connection?.send(content: envelope.data, completion: .idempotent)
    }

    private func receive(on connection: NWConnection) {
        connection.receive(minimumIncompleteLength: 4, maximumLength: 4) { [weak self] header, _, _, _ in
            guard let header, header.count == 4 else { return }
            let length = header.reduce(0) { $0 << 8 | Int($1) }
            guard length > 0, length < 1 << 20 else { return }
            connection.receive(minimumIncompleteLength: length, maximumLength: length) { body, _, _, _ in
                guard let body, let message = CastMessage(body: body) else { return }
                Task { @MainActor in
                    guard let self, connection === self.connection else { return }
                    self.handle(message)
                    self.receive(on: connection)
                }
            }
        }
    }

    private func handle(_ message: CastMessage) {
        guard let json = try? JSONDecoder().decode(JSON.self, from: Data(message.payload.utf8)),
              let type = json["type"].string else { return }
        switch type {
        case "PING":
            send(["type": "PONG"], on: .heartbeat, to: message.source)
        case "RECEIVER_STATUS":
            receiverChanged(json["status"]["applications"].list)
        case "MEDIA_STATUS":
            mediaChanged(json["status"].list.first)
        case "LAUNCH_ERROR", "LOAD_FAILED":
            end(failure: "\(device?.name ?? "The TV") couldn't play this.")
        case "CLOSE" where message.source == app?.transport:
            end()
        default:
            break
        }
    }

    private func receiverChanged(_ applications: [JSON]) {
        guard let running = applications.first(where: { $0["appId"].string == Self.receiverApp }),
              let transport = running["transportId"].string, let session = running["sessionId"].string else {
            // Someone else took the TV, or it was switched off from there.
            if app != nil { end() }
            return
        }
        guard app?.transport != transport else { return }
        app = (transport, session)
        send(["type": "CONNECT"], on: .connection, to: transport)
        if pending == nil {
            send(["type": "GET_STATUS"], on: .media, to: transport)
        } else {
            sendLoad()
        }
    }

    private func mediaChanged(_ media: JSON?) {
        guard let media else { return }
        mediaSession = media["mediaSessionId"].int ?? mediaSession
        let state = media["playerState"].string
        status.isPlaying = state == "PLAYING" || state == "BUFFERING"
        status.isBuffering = state == "BUFFERING" || state == "LOADING"
        status.time = media["currentTime"].double ?? status.time
        status.duration = media["media"]["duration"].double ?? status.duration
        onStatus?(status)
        if state == "IDLE", media["idleReason"].string == "ERROR" {
            end(failure: "\(device?.name ?? "The TV") couldn't play this.")
        }
    }
}
