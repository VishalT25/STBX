import Foundation

/// The envelope Google Cast speaks: a length-prefixed protobuf with six fields, whose
/// payload is JSON. Small enough to write here instead of shipping an SDK.
struct CastMessage: Equatable, Sendable {
    enum Channel: String, Sendable {
        case connection = "urn:x-cast:com.google.cast.tp.connection"
        case heartbeat = "urn:x-cast:com.google.cast.tp.heartbeat"
        case receiver = "urn:x-cast:com.google.cast.receiver"
        case media = "urn:x-cast:com.google.cast.media"
    }

    var source = "sender-0"
    let destination: String
    let channel: String
    let payload: String

    /// The frame to put on the wire.
    var data: Data {
        var body: [UInt8] = [0x08, 0]   // protocol_version = 2.1.0
        for (field, text) in [(2, source), (3, destination), (4, channel)] {
            body += [UInt8(field << 3 | 2)] + Self.varint(text.utf8.count) + text.utf8
        }
        body += [0x28, 0]               // payload_type = string
        body += [0x32] + Self.varint(payload.utf8.count) + payload.utf8
        let length = UInt32(body.count).bigEndian
        return withUnsafeBytes(of: length) { Data($0) } + Data(body)
    }

    init(source: String = "sender-0", destination: String, channel: String, payload: String) {
        self.source = source
        self.destination = destination
        self.channel = channel
        self.payload = payload
    }

    /// From a frame without its length prefix.
    init?(body: Data) {
        let bytes = [UInt8](body)
        var offset = 0
        var strings: [Int: String] = [:]
        func number() -> Int? {
            var value = 0, shift = 0
            while offset < bytes.count, shift < 35 {
                let byte = bytes[offset]
                offset += 1
                value |= Int(byte & 0x7F) << shift
                if byte < 0x80 { return value }
                shift += 7
            }
            return nil
        }
        while offset < bytes.count {
            guard let key = number(), let value = number() else { return nil }
            guard key & 7 == 2 else { continue }
            guard offset + value <= bytes.count else { return nil }
            strings[key >> 3] = String(bytes: bytes[offset ..< offset + value], encoding: .utf8)
            offset += value
        }
        guard let source = strings[2], let destination = strings[3], let channel = strings[4] else { return nil }
        self.init(source: source, destination: destination, channel: channel, payload: strings[6] ?? "")
    }

    private static func varint(_ value: Int) -> [UInt8] {
        var value = value
        var bytes: [UInt8] = []
        repeat {
            bytes.append(UInt8(value & 0x7F) | (value > 0x7F ? 0x80 : 0))
            value >>= 7
        } while value > 0
        return bytes
    }
}
