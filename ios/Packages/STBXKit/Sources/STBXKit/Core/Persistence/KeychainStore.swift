import Foundation
import Security

struct PortalSecretIdentity: Codable, Sendable, Equatable {
    var macAddress: String
    var serialNumber: String? = nil
    var deviceId: String? = nil
    var deviceId2: String? = nil
    var signature: String? = nil
}

enum KeychainStore {
    private static let service = "com.stbx.app.portal-identities"

    static func saveIdentity(_ identity: PortalSecretIdentity, for profileId: String) {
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

    static func loadIdentity(for profileId: String) -> PortalSecretIdentity? {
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

    static func deleteIdentity(for profileId: String) {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: service,
            kSecAttrAccount as String: profileId
        ]
        SecItemDelete(query as CFDictionary)
    }
}
