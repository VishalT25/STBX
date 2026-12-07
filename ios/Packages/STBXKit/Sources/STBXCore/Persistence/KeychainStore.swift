import Foundation
import Security

public struct PortalSecretIdentity: Codable, Sendable, Equatable {
    public var macAddress: String
    public var serialNumber: String?
    public var deviceId: String?
    public var deviceId2: String?
    public var signature: String?

    public init(
        macAddress: String,
        serialNumber: String? = nil,
        deviceId: String? = nil,
        deviceId2: String? = nil,
        signature: String? = nil
    ) {
        self.macAddress = macAddress
        self.serialNumber = serialNumber
        self.deviceId = deviceId
        self.deviceId2 = deviceId2
        self.signature = signature
    }
}

public enum KeychainStore {
    private static let service = "com.stbx.app.portal-identities"

    public static func saveIdentity(_ identity: PortalSecretIdentity, for profileId: String) {
        guard let data = try? JSONEncoder().encode(identity) else { return }
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: profileId
        ]
        SecItemDelete(query as CFDictionary)

        var addQuery = query
        addQuery[kSecValueData as String] = data
        addQuery[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        SecItemAdd(addQuery as CFDictionary, nil)
    }

    public static func loadIdentity(for profileId: String) -> PortalSecretIdentity? {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: profileId,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne
        ]
        var result: AnyObject?
        let status = SecItemCopyMatching(query as CFDictionary, &result)
        guard status == errSecSuccess, let data = result as? Data else { return nil }
        return try? JSONDecoder().decode(PortalSecretIdentity.self, from: data)
    }

    public static func deleteIdentity(for profileId: String) {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: profileId
        ]
        SecItemDelete(query as CFDictionary)
    }
}
