import CoreMedia
import Foundation

/// Apple's player accepts HEVC over HLS only in fragmented MP4; many portals serve it in MPEG
/// transport streams, which plays as sound with no picture. This rewraps one segment: the
/// compressed video and AAC are copied untouched, so there is no quality loss and little work.
public enum HEVCRepackager {
    public struct Output {
        /// The initialisation section (`EXT-X-MAP`), the same for every segment of a stream.
        public let initialization: Data
        public let fragment: Data
    }

    private struct Sample {
        var data: [UInt8]
        var dts: Int64
        var pts: Int64
        var isSync = true
    }

    private struct Audio {
        var config: [UInt8]
        var sampleRate: Int
        var channels: Int
        var frames: [[UInt8]] = []
        var start: Int64
    }

    /// Whether a transport stream's video is HEVC.
    public static func isHEVC(_ segment: Data) -> Bool {
        elementaryStreams([UInt8](segment)).contains { $0.0 == .video }
    }

    /// Nil when the segment holds no HEVC with its parameter sets.
    public static func repackage(_ segment: Data, sequence: Int) -> Output? {
        var parameters: [Int: [UInt8]] = [:]
        var video: [Sample] = []
        var audio: Audio?

        for (kind, pes) in elementaryStreams([UInt8](segment)) {
            guard let unit = timestamps(pes) else { continue }
            if kind == .video {
                var sample = Sample(data: [], dts: unit.dts, pts: unit.pts, isSync: false)
                for nal in nalUnits(unit.payload) {
                    let type = Int(nal[nal.startIndex] >> 1 & 0x3F)
                    switch type {
                    case 32, 33, 34: parameters[type] = Array(nal)   // VPS, SPS, PPS
                    case 35: continue                                 // access unit delimiter
                    default:
                        if (16...21).contains(type) { sample.isSync = true }
                        sample.data += bytes(UInt32(nal.count)) + nal
                    }
                }
                if !sample.data.isEmpty { video.append(sample) }
            } else {
                var offset = unit.payload.startIndex
                while offset + 7 <= unit.payload.endIndex, unit.payload[offset] == 0xFF {
                    let h = Array(unit.payload[offset ..< offset + 7])
                    let length = Int(h[3] & 3) << 11 | Int(h[4]) << 3 | Int(h[5] >> 5)
                    let header = h[1] & 1 == 1 ? 7 : 9
                    guard length > header, offset + length <= unit.payload.endIndex else { break }
                    if audio == nil {
                        let object = (h[2] >> 6) + 1, rate = h[2] >> 2 & 0x0F
                        let channels = (h[2] & 1) << 2 | h[3] >> 6
                        let rates = [96_000, 88_200, 64_000, 48_000, 44_100, 32_000, 24_000, 22_050, 16_000]
                        guard Int(rate) < rates.count else { break }
                        audio = Audio(
                            config: [object << 3 | rate >> 1, rate << 7 | channels << 3],
                            sampleRate: rates[Int(rate)], channels: Int(channels), start: unit.pts
                        )
                    }
                    audio?.frames.append(Array(unit.payload[offset + header ..< offset + length]))
                    offset += length
                }
            }
        }

        guard !video.isEmpty, let sets = parameters[32], let sps = parameters[33], let pps = parameters[34],
              let format = videoFormat([sets, sps, pps]) else { return nil }
        return Output(
            initialization: initialization(format, audio: audio),
            fragment: fragment(sequence, video: video, audio: audio)
        )
    }

    // MARK: - Reading the transport stream

    private enum Kind { case video, audio }

    /// Each PES of the HEVC and AAC streams, in order.
    private static func elementaryStreams(_ data: [UInt8]) -> [(Kind, [UInt8])] {
        var tablePID = -1
        var kinds: [Int: Kind] = [:]
        var open: [Int: [UInt8]] = [:]
        var done: [(Kind, [UInt8])] = []

        for start in stride(from: 0, to: data.count - 187, by: 188) where data[start] == 0x47 {
            let pid = Int(data[start + 1] & 0x1F) << 8 | Int(data[start + 2])
            let begins = data[start + 1] & 0x40 != 0
            guard data[start + 3] & 0x10 != 0 else { continue }
            var offset = start + 4
            if data[start + 3] & 0x20 != 0 { offset += 1 + Int(data[start + 4]) }
            let end = start + 188
            guard offset < end else { continue }

            if pid == 0 || pid == tablePID {
                let s = offset + 1 + Int(data[offset])
                guard begins, s + 12 < end else { continue }
                if pid == 0 {
                    tablePID = Int(data[s + 10] & 0x1F) << 8 | Int(data[s + 11])
                    continue
                }
                let last = min(end, s + 3 + (Int(data[s + 1] & 0x0F) << 8 | Int(data[s + 2])) - 4)
                var entry = s + 12 + (Int(data[s + 10] & 0x0F) << 8 | Int(data[s + 11]))
                while entry + 5 <= last {
                    let stream = Int(data[entry + 1] & 0x1F) << 8 | Int(data[entry + 2])
                    if data[entry] == 0x24 { kinds[stream] = .video }
                    if data[entry] == 0x0F, !kinds.values.contains(.audio) { kinds[stream] = .audio }
                    entry += 5 + (Int(data[entry + 3] & 0x0F) << 8 | Int(data[entry + 4]))
                }
            } else if let kind = kinds[pid] {
                if begins {
                    if let finished = open[pid] { done.append((kind, finished)) }
                    open[pid] = []
                }
                open[pid]?.append(contentsOf: data[offset ..< end])
            }
        }
        for (pid, rest) in open { done.append((kinds[pid] ?? .video, rest)) }
        return done
    }

    private static func timestamps(_ pes: [UInt8]) -> (pts: Int64, dts: Int64, payload: ArraySlice<UInt8>)? {
        guard pes.count > 14, pes[0] == 0, pes[1] == 0, pes[2] == 1, pes[7] & 0x80 != 0 else { return nil }
        func stamp(_ i: Int) -> Int64 {
            var value = Int64(pes[i] >> 1 & 0x07) << 30
            value |= Int64(pes[i + 1]) << 22 | Int64(pes[i + 2] >> 1) << 15
            value |= Int64(pes[i + 3]) << 7 | Int64(pes[i + 4] >> 1)
            return value
        }
        let payload = 9 + Int(pes[8])
        guard payload < pes.count else { return nil }
        let pts = stamp(9)
        return (pts, pes[7] & 0x40 != 0 ? stamp(14) : pts, pes[payload...])
    }

    private static func nalUnits(_ data: ArraySlice<UInt8>) -> [ArraySlice<UInt8>] {
        var codes: [(start: Int, body: Int)] = []
        var i = data.startIndex
        while i + 2 < data.endIndex {
            if data[i] == 0, data[i + 1] == 0, data[i + 2] == 1 {
                codes.append((i > data.startIndex && data[i - 1] == 0 ? i - 1 : i, i + 3))
                i += 3
            } else {
                i += 1
            }
        }
        return codes.indices.compactMap { n in
            let end = n + 1 < codes.count ? codes[n + 1].start : data.endIndex
            return codes[n].body < end ? data[codes[n].body ..< end] : nil
        }
    }

    // MARK: - Writing MP4

    /// CoreMedia reads the parameter sets and builds the `hvcC` record and picture size.
    private static func videoFormat(_ sets: [[UInt8]]) -> (config: [UInt8], width: Int, height: Int)? {
        let pointers = sets.map { set -> UnsafeMutablePointer<UInt8> in
            let p = UnsafeMutablePointer<UInt8>.allocate(capacity: set.count)
            p.initialize(from: set, count: set.count)
            return p
        }
        defer { pointers.forEach { $0.deallocate() } }
        var description: CMFormatDescription?
        let status = CMVideoFormatDescriptionCreateFromHEVCParameterSets(
            allocator: nil,
            parameterSetCount: sets.count,
            parameterSetPointers: pointers.map { UnsafePointer($0) },
            parameterSetSizes: sets.map(\.count),
            nalUnitHeaderLength: 4,
            extensions: nil,
            formatDescriptionOut: &description
        )
        guard status == noErr, let description,
              let atoms = CMFormatDescriptionGetExtension(
                  description, extensionKey: kCMFormatDescriptionExtension_SampleDescriptionExtensionAtoms
              ) as? [String: Any],
              let config = atoms["hvcC"] as? Data else { return nil }
        let size = CMVideoFormatDescriptionGetDimensions(description)
        return ([UInt8](config), Int(size.width), Int(size.height))
    }

    private static func bytes<T: FixedWidthInteger>(_ value: T) -> [UInt8] {
        withUnsafeBytes(of: value.bigEndian) { Array($0) }
    }

    private static func box(_ type: String, _ parts: [UInt8]...) -> [UInt8] {
        let body = parts.flatMap { $0 }
        return bytes(UInt32(body.count + 8)) + Array(type.utf8) + body
    }

    private static func full(_ type: String, version: UInt8 = 0, flags: UInt32 = 0, _ parts: [UInt8]...) -> [UInt8] {
        box(type, [version] + bytes(flags).dropFirst(), parts.flatMap { $0 })
    }

    private static let matrix: [UInt8] = [UInt32(0x10000), 0, 0, 0, 0x10000, 0, 0, 0, 0x4000_0000].flatMap { bytes($0) }

    private static func track(id: UInt32, timescale: Int, handler: String, width: Int, height: Int, entry: [UInt8]) -> [UInt8] {
        let zero = bytes(UInt32(0))
        let isVideo = handler == "vide"
        let header = full("tkhd", flags: 7, zero, zero, bytes(id), zero, zero, zero, zero, bytes(UInt32(0)),
                          bytes(UInt16(isVideo ? 0 : 0x0100)), bytes(UInt16(0)), matrix,
                          bytes(UInt32(width << 16)), bytes(UInt32(height << 16)))
        let table = box("stbl",
                        full("stsd", bytes(UInt32(1)), entry),
                        full("stts", zero), full("stsc", zero), full("stsz", zero, zero), full("stco", zero))
        let media = box("mdia",
                        full("mdhd", zero, zero, bytes(UInt32(timescale)), zero, bytes(UInt16(0x55C4)), bytes(UInt16(0))),
                        full("hdlr", zero, Array(handler.utf8), zero, zero, zero, [0]),
                        box("minf",
                            isVideo ? full("vmhd", flags: 1, zero, zero) : full("smhd", zero),
                            box("dinf", full("dref", bytes(UInt32(1)), full("url ", flags: 1))),
                            table))
        return box("trak", header, media)
    }

    private static func initialization(_ video: (config: [UInt8], width: Int, height: Int), audio: Audio?) -> Data {
        let zero = bytes(UInt32(0))
        let reserved: [UInt8] = [0, 0, 0, 0, 0, 0] + bytes(UInt16(1))
        let picture = box("hvc1", reserved, [UInt8](repeating: 0, count: 16),
                          bytes(UInt16(video.width)), bytes(UInt16(video.height)),
                          bytes(UInt32(0x48_0000)), bytes(UInt32(0x48_0000)), zero, bytes(UInt16(1)),
                          [UInt8](repeating: 0, count: 32), bytes(UInt16(24)), bytes(UInt16(0xFFFF)),
                          box("hvcC", video.config))
        var tracks = track(id: 1, timescale: 90_000, handler: "vide", width: video.width, height: video.height, entry: picture)
        var extends = full("trex", bytes(UInt32(1)), bytes(UInt32(1)), zero, zero, zero)

        if let audio {
            // MPEG-4 elementary stream descriptor around the AudioSpecificConfig.
            let specific: [UInt8] = [5, UInt8(audio.config.count)] + audio.config
            let decoder: [UInt8] = [4, UInt8(13 + specific.count), 0x40, 0x15, 0, 0, 0] + zero + zero + specific
            let stream: [UInt8] = [3, UInt8(3 + decoder.count + 3), 0, 0, 0] + decoder + [6, 1, 2]
            let sound = box("mp4a", reserved, zero, zero, bytes(UInt16(audio.channels)), bytes(UInt16(16)), zero,
                            bytes(UInt32(audio.sampleRate << 16)), full("esds", stream))
            tracks += track(id: 2, timescale: audio.sampleRate, handler: "soun", width: 0, height: 0, entry: sound)
            extends += full("trex", bytes(UInt32(2)), bytes(UInt32(1)), zero, zero, zero)
        }

        let movie = full("mvhd", zero, zero, bytes(UInt32(1000)), zero, bytes(UInt32(0x10000)), bytes(UInt16(0x0100)),
                         [UInt8](repeating: 0, count: 10), matrix, [UInt8](repeating: 0, count: 24), bytes(UInt32(3)))
        return Data(box("ftyp", Array("iso6".utf8), zero, Array("iso6mp41".utf8))
                    + box("moov", movie, tracks, box("mvex", extends)))
    }

    private static func fragment(_ sequence: Int, video: [Sample], audio: Audio?) -> Data {
        let videoBytes = video.reduce(0) { $0 + $1.data.count }

        func movieFragment(videoOffset: Int, audioOffset: Int) -> [UInt8] {
            var rows: [UInt8] = []
            for (i, sample) in video.enumerated() {
                let next = i + 1 < video.count ? video[i + 1].dts : sample.dts + (i > 0 ? sample.dts - video[i - 1].dts : 3003)
                rows += bytes(UInt32(max(0, next - sample.dts))) + bytes(UInt32(sample.data.count))
                rows += bytes(UInt32(sample.isSync ? 0x0200_0000 : 0x0101_0000))
                rows += bytes(Int32(sample.pts - sample.dts))
            }
            var fragments = box("traf",
                                full("tfhd", flags: 0x02_0000, bytes(UInt32(1))),
                                full("tfdt", version: 1, bytes(UInt64(video[0].dts))),
                                full("trun", version: 1, flags: 0x00_0F01, bytes(UInt32(video.count)), bytes(Int32(videoOffset)), rows))
            if let audio, !audio.frames.isEmpty {
                let sizes = audio.frames.flatMap { bytes(UInt32(1024)) + bytes(UInt32($0.count)) }
                fragments += box("traf",
                                 full("tfhd", flags: 0x02_0000, bytes(UInt32(2))),
                                 full("tfdt", version: 1, bytes(UInt64(audio.start * Int64(audio.sampleRate) / 90_000))),
                                 full("trun", flags: 0x00_0301, bytes(UInt32(audio.frames.count)), bytes(Int32(audioOffset)), sizes))
            }
            return box("moof", full("mfhd", bytes(UInt32(max(1, sequence)))), fragments)
        }

        // Data offsets are measured from the start of the moof, whose size doesn't depend on them.
        let size = movieFragment(videoOffset: 0, audioOffset: 0).count
        var output = movieFragment(videoOffset: size + 8, audioOffset: size + 8 + videoBytes)
        let payload = video.flatMap(\.data) + (audio?.frames.flatMap { $0 } ?? [])
        output += bytes(UInt32(payload.count + 8)) + Array("mdat".utf8) + payload
        return Data(output)
    }
}
