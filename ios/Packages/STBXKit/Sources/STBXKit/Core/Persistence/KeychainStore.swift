import Foundation
import Security

struct PortalSecretIdentity: Codable, Sendable, Equatable {
    var macAddress: String
    var serialNumber: String?
    var deviceId: String?
    var deviceId2: String?
    var signature: String?
}

/// Codable secrets, one keychain item per account, kept on this device only.
enum KeychainStore {
    private static let service = "com.stbx.app.portal-identities"

    private static func query(_ account: String) -> [String: Any] {
        [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: account
        ]
    }

    static func save(_ value: some Encodable, for account: String) {
        guard let data = try? JSONEncoder().encode(value) else { return }
        delete(account)
        var item = query(account)
        item[kSecValueData as String] = data
        item[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        SecItemAdd(item as CFDictionary, nil)
    }

    static func load<Value: Decodable>(_ type: Value.Type, for account: String) -> Value? {
        var item = query(account)
        item[kSecReturnData as String] = true
        item[kSecMatchLimit as String] = kSecMatchLimitOne
        var result: AnyObject?
        guard SecItemCopyMatching(item as CFDictionary, &result) == errSecSuccess,
              let data = result as? Data else { return nil }
        return try? JSONDecoder().decode(type, from: data)
    }

    static func delete(_ account: String) {
        SecItemDelete(query(account) as CFDictionary)
    }
}
