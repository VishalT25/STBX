import CryptoKit
import Foundation

public struct HardwareIdentity: Sendable, Equatable {
    public let macAddress: String
    public let serialNumber: String
    public let deviceId: String
    public let deviceId2: String
    public let signature: String
    public let hwVersion: String
    public let stbType: String
    public let prehash: String

    public init(
        macAddress: String,
        serialNumber: String,
        deviceId: String,
        deviceId2: String,
        signature: String,
        hwVersion: String,
        stbType: String,
        prehash: String
    ) {
        self.macAddress = macAddress
        self.serialNumber = serialNumber
        self.deviceId = deviceId
        self.deviceId2 = deviceId2
        self.signature = signature
        self.hwVersion = hwVersion
        self.stbType = stbType
        self.prehash = prehash
    }
}

public enum StalkerCrypto {
    public static let magUserAgent = "Mozilla/5.0 (QtEmbedded; U; Linux; C) AppleWebKit/533.3 (KHTML, like Gecko) MAG200 stbapp ver: 4 rev: 272 Safari/533.3"
    public static let magXUserAgent = "Model: MAG250; Link: WiFi"

    public static func generateRandomMac() -> String {
        let bytes = (0..<3).map { _ in
            String(format: "%02X", Int.random(in: 0...255))
        }
        return "00:1A:79:\(bytes.joined(separator: ":"))"
    }

    /// Deterministic 13-char MAG serial number (MMYYYYNXXXXXX) via FNV-1a 32-bit hash.
    /// Matches `client/src/utils/hardwareIdentity.ts` and `server/src/stalkerService.ts`.
    public static func generateSerialFromMac(_ macAddress: String) -> String {
        let trimmed = macAddress.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        let clean = trimmed.isEmpty ? "00:1A:79:00:00:00" : trimmed

        var hash: UInt32 = 2_166_136_261
        for scalar in clean.utf16 {
            hash ^= UInt32(scalar)
            hash = hash &* 16_777_619
        }

        let month = String(format: "%02d", Int((hash % 12) + 1))
        let year = String(2017 + Int((hash >> 4) % 7))
        let fullHex = String(format: "%08X", hash)
        let hex6 = String(fullHex.prefix(6))
        return "\(month)\(year)N\(hex6)"
    }

    public static func sha1Hex(_ input: String) -> String {
        let digest = Insecure.SHA1.hash(data: Data(input.utf8))
        return digest.map { String(format: "%02X", $0) }.joined()
    }

    public static func sha256Hex(_ input: String) -> String {
        let digest = SHA256.hash(data: Data(input.utf8))
        return digest.map { String(format: "%02X", $0) }.joined()
    }

    public static func deriveHardwareIdentity(
        macAddress: String,
        serialNumber: String? = nil,
        deviceId: String? = nil,
        deviceId2: String? = nil,
        signature: String? = nil,
        hwVersion: String? = nil,
        stbType: String? = nil
    ) -> HardwareIdentity {
        let cleanMac = macAddress.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        let effectiveMac = cleanMac.isEmpty ? "00:1A:79:00:00:00" : cleanMac

        let sn = (serialNumber?.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty == false)
            ? serialNumber!.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
            : generateSerialFromMac(effectiveMac)

        let dev1 = (deviceId?.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty == false)
            ? deviceId!.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
            : sha256Hex(effectiveMac)

        let dev2 = (deviceId2?.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty == false)
            ? deviceId2!.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
            : sha256Hex("\(sn):\(effectiveMac)")

        let sig = (signature?.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty == false)
            ? signature!.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
            : sha256Hex("\(sn)\(effectiveMac)\(dev1)\(dev2)")

        let hw = (hwVersion?.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty == false)
            ? hwVersion!.trimmingCharacters(in: .whitespacesAndNewlines)
            : "1.7-BD-00"

        let stb = (stbType?.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty == false)
            ? stbType!.trimmingCharacters(in: .whitespacesAndNewlines)
            : "MAG250"

        return HardwareIdentity(
            macAddress: effectiveMac,
            serialNumber: sn,
            deviceId: dev1,
            deviceId2: dev2,
            signature: sig,
            hwVersion: hw,
            stbType: stb,
            prehash: sha1Hex(sn)
        )
    }

    public static func buildMAGHeaders(
        macAddress: String,
        token: String? = nil,
        targetURL: URL? = nil,
        extraCookie: String? = nil
    ) -> [String: String] {
        let cleanMac = macAddress.trimmingCharacters(in: .whitespacesAndNewlines).uppercased()
        let effectiveMac = cleanMac.isEmpty ? "00:1A:79:00:00:00" : cleanMac
        let encodedMac = effectiveMac.addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? effectiveMac

        var cookie = "mac=\(encodedMac); stb_lang=en; timezone=GMT; keep_alive=1"
        if let extraCookie, !extraCookie.isEmpty {
            cookie += "; \(extraCookie)"
        }

        var headers: [String: String] = [
            "User-Agent": magUserAgent,
            "X-User-Agent": magXUserAgent,
            "Cookie": cookie,
            "Accept": "*/*",
            "Accept-Language": "en-US,en;q=0.9",
            "X-Requested-With": "XMLHttpRequest",
            "Pragma": "no-cache",
            "Cache-Control": "no-cache"
        ]

        if let targetURL, let scheme = targetURL.scheme, let host = targetURL.host {
            let portSuffix = targetURL.port.map { ":\($0)" } ?? ""
            let origin = "\(scheme)://\(host)\(portSuffix)"
            headers["Origin"] = origin
            headers["Referer"] = "\(origin)/c/"
        }

        if let token, !token.isEmpty {
            headers["Authorization"] = "Bearer \(token)"
        }

        return headers
    }
}
