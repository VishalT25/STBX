import Foundation

/// A portal reply. Portals are loose about types ("1", 1 and true all appear), so the
/// accessors coerce and everything else in the app stays strictly typed.
enum JSON: Decodable, Sendable, Equatable {
    case object([String: JSON])
    case array([JSON])
    case string(String)
    case number(Double)
    case bool(Bool)
    case null

    init(from decoder: Decoder) throws {
        let value = try decoder.singleValueContainer()
        if value.decodeNil() {
            self = .null
        } else if let bool = try? value.decode(Bool.self) {
            self = .bool(bool)
        } else if let number = try? value.decode(Double.self) {
            self = .number(number)
        } else if let string = try? value.decode(String.self) {
            self = .string(string)
        } else if let array = try? value.decode([JSON].self) {
            self = .array(array)
        } else {
            self = .object(try value.decode([String: JSON].self))
        }
    }

    subscript(_ key: String) -> JSON {
        if case .object(let fields) = self { return fields[key] ?? .null }
        return .null
    }

    var list: [JSON] {
        if case .array(let items) = self { return items }
        return []
    }

    var string: String? {
        switch self {
        case .string(let text): text
        case .number(let number): Int(exactly: number).map(String.init) ?? String(number)
        case .bool(let flag): flag ? "1" : "0"
        case .object, .array, .null: nil
        }
    }

    /// `string`, treating "" as missing.
    var text: String? { string.flatMap { $0.isEmpty ? nil : $0 } }
    var double: Double? { string.flatMap(Double.init) }
    var int: Int? { double.flatMap { Int(exactly: $0.rounded(.towardZero)) } }
    var flag: Bool { int == 1 }
}
