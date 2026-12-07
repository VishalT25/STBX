import Foundation

/// Thread-safe actor cookie jar matching `cdnCookieJar` in `server/src/streamProxy.ts`.
public actor CDNCookieStore {
    private var entries: [String: [String: String]] = [:]
    private let maxBuckets = 500

    public init() {}

    private func bucketKey(for url: URL) -> String {
        let host = (url.host ?? "").lowercased()
        let firstSegment = url.pathComponents.dropFirst().first ?? ""
        return "\(host)/\(firstSegment)"
    }

    public func store(setCookieHeaders: [String], for url: URL) {
        guard !setCookieHeaders.isEmpty else { return }
        let key = bucketKey(for: url)
        var bucket = entries[key] ?? [:]

        for header in setCookieHeaders {
            let pair = header.split(separator: ";", maxSplits: 1).first.map(String.init) ?? ""
            guard let eqIdx = pair.firstIndex(of: "=") else { continue }
            let name = String(pair[..<eqIdx]).trimmingCharacters(in: .whitespaces)
            let value = String(pair[pair.index(after: eqIdx)...]).trimmingCharacters(in: .whitespaces)
            if !name.isEmpty {
                bucket[name] = value
            }
        }

        if entries.count >= maxBuckets, entries[key] == nil, let oldest = entries.keys.first {
            entries.removeValue(forKey: oldest)
        }
        entries[key] = bucket
    }

    public func store(from response: HTTPURLResponse, url: URL) {
        var headers: [String] = []
        for (k, v) in response.allHeaderFields {
            if let keyStr = k as? String, keyStr.caseInsensitiveCompare("Set-Cookie") == .orderedSame,
               let valStr = v as? String {
                headers.append(valStr)
            }
        }
        store(setCookieHeaders: headers, for: url)
    }

    public func cookieHeader(for url: URL) -> String? {
        let host = (url.host ?? "").lowercased()
        let specificKey = bucketKey(for: url)
        let hostPrefix = "\(host)/"

        var merged: [String: String] = [:]
        for (k, bucket) in entries where k == specificKey || k.hasPrefix(hostPrefix) {
            for (name, value) in bucket {
                merged[name] = value
            }
        }
        guard !merged.isEmpty else { return nil }
        return merged.map { "\($0.key)=\($0.value)" }.sorted().joined(separator: "; ")
    }

    public func clear() {
        entries.removeAll()
    }
}
