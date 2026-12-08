import Foundation

/// Some live encoders misplace the H.264 access unit delimiter around the setup (SPS/PPS), and
/// Apple's player then can't attach the setup to the first picture: a frozen frame for 10-15
/// seconds while sound plays. Two forms have been seen:
///
/// - setup *before* the delimiter (it must come first): the delimiter is moved to the front;
/// - a *second* delimiter between setup and picture, splitting them: it is blanked to zeros,
///   which the byte stream format allows as padding.
///
/// Both are done in place: no packet changes size.
public enum AccessUnitRepair {
    public static func needsRepair(_ segment: Data) -> Bool {
        var copy = [UInt8](segment)
        return apply(&copy) > 0
    }

    public static func repair(_ segment: Data) -> Data {
        var copy = [UInt8](segment)
        return apply(&copy) > 0 ? Data(copy) : segment
    }

    /// Returns how many pictures were reordered.
    private static func apply(_ data: inout [UInt8]) -> Int {
        var repaired = 0
        for packet in stride(from: 0, through: data.count - 188, by: 188) {
            // Only packets that start a video PES.
            guard data[packet] == 0x47, data[packet + 1] & 0x40 != 0 else { continue }
            let header = packet + 4 + (data[packet + 3] & 0x20 != 0 ? 1 + Int(data[packet + 4]) : 0)
            let end = packet + 188
            guard header + 9 < end, data[header] == 0, data[header + 1] == 0, data[header + 2] == 1,
                  data[header + 3] & 0xF0 == 0xE0 else { continue }
            let payload = header + 9 + Int(data[header + 8])
            guard payload < end else { continue }

            let units = startCodes(data, payload ..< end)
            let types = units.map { data[$0.type] & 0x1F }
            guard let delimiter = types.indices.last(where: { types[$0] == 9 }),
                  delimiter > 0, delimiter + 1 < units.count,
                  types[..<delimiter].contains(7) else { continue }
            let from = units[delimiter].start
            let to = units[delimiter + 1].start

            if types[0] == 7 {
                let first = units[0].start
                data.replaceSubrange(first ..< to, with: Array(data[from ..< to]) + Array(data[first ..< from]))
            } else if types[0] == 9 {
                data.replaceSubrange(from ..< to, with: repeatElement(0, count: to - from))
            } else {
                continue
            }
            repaired += 1
        }
        return repaired
    }

    /// Where each NAL unit's start code begins, and where its type byte is.
    private static func startCodes(_ data: [UInt8], _ range: Range<Int>) -> [(start: Int, type: Int)] {
        var found: [(start: Int, type: Int)] = []
        var i = range.lowerBound
        while i + 3 < range.upperBound {
            if data[i] == 0, data[i + 1] == 0, data[i + 2] == 1 {
                let start = i > range.lowerBound && data[i - 1] == 0 ? i - 1 : i
                found.append((start, i + 3))
                i += 3
            } else {
                i += 1
            }
        }
        return found
    }
}
