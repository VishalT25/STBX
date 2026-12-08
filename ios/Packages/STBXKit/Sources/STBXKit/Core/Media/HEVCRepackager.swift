import CoreMedia
import Foundation

/// Apple's player accepts HEVC over HLS only in fragmented MP4; many portals serve it in MPEG
/// transport streams, which plays as sound with no picture. This rewraps one segment: the
/// compressed video and sound (AAC, AC-3 or E-AC-3) are copied untouched, so there is no quality loss and little work.
enum HEVCRepackager {
    struct Output {
        /// The initialisation section (`EXT-X-MAP`), the same for every segment of a stream.
        let initialization: Data
        let fragment: Data
    }

    private struct Sample {
        var data: [UInt8]
        var dts: Int64
        var pts: Int64
        var isSync = true
    }

    private struct Sound {
        let track: AudioTrack
        let start: Int64
    }

    /// Whether a transport stream's video is HEVC.
    static func isHEVC(_ segment: Data) -> Bool {
        elementaryStreams([UInt8](segment)).contains { $0.0 == .video }
    }

    /// Nil when the segment holds no HEVC with its parameter sets.
    static func repackage(_ segment: Data, sequence: Int) -> Output? {
        var parameters: [Int: [UInt8]] = [:]
        var video: [Sample] = []
        var sound: [UInt8] = []
        var soundStart: (format: AudioTrack.Format, pts: Int64)?

        for (kind, pes) in elementaryStreams([UInt8](segment)) {
            guard let unit = timestamps(pes) else { continue }
            switch kind {
            case .video:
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
            case .audio(let format):
                if soundStart == nil { soundStart = (format, unit.pts) }
                sound += unit.payload
            }
        }

        let audio = soundStart.flatMap { start in
            AudioTrack(start.format, stream: sound).map { Sound(track: $0, start: start.pts) }
        }
        guard !video.isEmpty, let sets = parameters[32], let sps = parameters[33], let pps = parameters[34],
              let format = videoFormat([sets, sps, pps]) else { return nil }
        return Output(
            initialization: initialization(format, audio: audio),
            fragment: fragment(sequence, video: video, audio: audio)
        )
    }

    // MARK: - Reading the transport stream

    private enum Kind: Equatable {
        case video
        case audio(AudioTrack.Format)
    }

    /// Each PES of the HEVC stream and the first audio stream, in order.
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
                    let descriptors = Int(data[entry + 3] & 0x0F) << 8 | Int(data[entry + 4])
                    if data[entry] == 0x24 {
                        kinds[stream] = .video
                    } else if !kinds.values.contains(where: { $0 != .video }),
                              let format = audioFormat(data[entry], data[entry + 5 ..< min(end, entry + 5 + descriptors)]) {
                        kinds[stream] = .audio(format)
                    }
                    entry += 5 + descriptors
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

    /// ATSC gives Dolby its own stream types; DVB sends private data with a descriptor.
    private static func audioFormat(_ type: UInt8, _ descriptors: ArraySlice<UInt8>) -> AudioTrack.Format? {
        switch type {
        case 0x0F: return .aac
        case 0x81, 0x87: return .dolby
        case 0x06:
            var i = descriptors.startIndex
            while i + 1 < descriptors.endIndex {
                if descriptors[i] == 0x6A || descriptors[i] == 0x7A { return .dolby }
                i += 2 + Int(descriptors[i + 1])
            }
            return nil
        default: return nil
        }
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

    /// MPEG-4 elementary stream descriptor around the AudioSpecificConfig.
    private static func elementaryDescriptor(_ config: [UInt8]) -> [UInt8] {
        let zero = bytes(UInt32(0))
        let specific: [UInt8] = [5, UInt8(config.count)] + config
        let decoder: [UInt8] = [4, UInt8(13 + specific.count), 0x40, 0x15, 0, 0, 0] + zero + zero + specific
        return [3, UInt8(3 + decoder.count + 3), 0, 0, 0] + decoder + [6, 1, 2]
    }

    private static func initialization(_ video: (config: [UInt8], width: Int, height: Int), audio: Sound?) -> Data {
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
            let rate = audio.track.sampleRate
            let fields = reserved + zero + zero + bytes(UInt16(audio.track.channels)) + bytes(UInt16(16)) + zero
                + bytes(UInt32(rate << 16))
            let entry = switch audio.track.codec {
            case .aac(let config): box("mp4a", fields, full("esds", elementaryDescriptor(config)))
            case .ac3(let descriptor): box("ac-3", fields, box("dac3", descriptor))
            case .eac3(let descriptor): box("ec-3", fields, box("dec3", descriptor))
            }
            tracks += track(id: 2, timescale: rate, handler: "soun", width: 0, height: 0, entry: entry)
            extends += full("trex", bytes(UInt32(2)), bytes(UInt32(1)), zero, zero, zero)
        }

        let movie = full("mvhd", zero, zero, bytes(UInt32(1000)), zero, bytes(UInt32(0x10000)), bytes(UInt16(0x0100)),
                         [UInt8](repeating: 0, count: 10), matrix, [UInt8](repeating: 0, count: 24), bytes(UInt32(3)))
        return Data(box("ftyp", Array("iso6".utf8), zero, Array("iso6mp41".utf8))
                    + box("moov", movie, tracks, box("mvex", extends)))
    }

    private static func fragment(_ sequence: Int, video: [Sample], audio: Sound?) -> Data {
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
            if let audio {
                let duration = bytes(UInt32(audio.track.samplesPerFrame))
                let sizes = audio.track.frames.flatMap { duration + bytes(UInt32($0.count)) }
                fragments += box("traf",
                                 full("tfhd", flags: 0x02_0000, bytes(UInt32(2))),
                                 full("tfdt", version: 1, bytes(UInt64(audio.start * Int64(audio.track.sampleRate) / 90_000))),
                                 full("trun", flags: 0x00_0301, bytes(UInt32(audio.track.frames.count)), bytes(Int32(audioOffset)), sizes))
            }
            return box("moof", full("mfhd", bytes(UInt32(max(1, sequence)))), fragments)
        }

        // Data offsets are measured from the start of the moof, whose size doesn't depend on them.
        let size = movieFragment(videoOffset: 0, audioOffset: 0).count
        var output = movieFragment(videoOffset: size + 8, audioOffset: size + 8 + videoBytes)
        let payload = video.flatMap(\.data) + (audio?.track.frames.flatMap { $0 } ?? [])
        output += bytes(UInt32(payload.count + 8)) + Array("mdat".utf8) + payload
        return Data(output)
    }
}
