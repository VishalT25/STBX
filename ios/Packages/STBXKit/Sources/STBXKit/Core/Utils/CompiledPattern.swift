import Foundation

/// A regular expression compiled once. `String.range(of:options: .regularExpression)` and
/// `replacingOccurrences(... .regularExpression)` recompile on every call, which was the
/// dominant cost of rendering channel and poster grids.
struct CompiledPattern: @unchecked Sendable {
    // NSRegularExpression is immutable and documented thread-safe.
    private let regex: NSRegularExpression

    init(_ pattern: String, caseInsensitive: Bool = false) {
        // Patterns are compile-time literals; a failure here is a programmer error.
        regex = try! NSRegularExpression(pattern: pattern, options: caseInsensitive ? [.caseInsensitive] : [])
    }

    func matches(_ s: String) -> Bool {
        regex.firstMatch(in: s, range: NSRange(s.startIndex..., in: s)) != nil
    }

    func firstMatch(in s: String) -> NSTextCheckingResult? {
        regex.firstMatch(in: s, range: NSRange(s.startIndex..., in: s))
    }

    func replacing(in s: String, with template: String) -> String {
        regex.stringByReplacingMatches(in: s, range: NSRange(s.startIndex..., in: s), withTemplate: template)
    }
}

/// Thread-safe memo for pure string-keyed parsers. NSCache evicts under memory pressure.
final class MemoCache<Value>: @unchecked Sendable {
    private final class Box { let value: Value; init(_ v: Value) { value = v } }
    private let cache = NSCache<NSString, Box>()

    init(countLimit: Int) { cache.countLimit = countLimit }

    func value(for key: String, _ compute: () -> Value) -> Value {
        if let hit = cache.object(forKey: key as NSString) { return hit.value }
        let v = compute()
        cache.setObject(Box(v), forKey: key as NSString)
        return v
    }
}
