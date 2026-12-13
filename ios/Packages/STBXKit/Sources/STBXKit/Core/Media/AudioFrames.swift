import Foundation

/// The sound of one transport stream segment, split into frames ready for MP4.
struct AudioTrack {
    enum Codec {
        case aac(config: [UInt8])
        /// `descriptor` is the payload of the `dac3` or `dec3` box.
        case ac3(descriptor: [UInt8])
        case eac3(descriptor: [UInt8])
    }

    /// What the programme map says a stream holds.
    enum Format { case aac, dolby }

    let codec: Codec
    let sampleRate: Int
    let channels: Int
    let samplesPerFrame: Int
    var frames: [[UInt8]] = []

    init?(_ format: Format, stream: [UInt8]) {
        var offset = 0
        var track: AudioTrack?
        while offset + 7 <= stream.count {
            let header = Array(stream[offset ..< min(offset + 8, stream.count)])
            let found = format == .aac ? Self.adts(header) : Self.dolby(header)
            // Not at a frame start: step forward until one lines up.
            guard let found, offset + found.length <= stream.count else {
                offset += 1
                continue
            }
            let frame = stream[offset + found.skip ..< offset + found.length]
            if found.dependent, let last = track?.frames.indices.last {
                // E-AC-3 channels beyond 5.1 travel in a second frame of the same instant.
                track?.frames[last] += frame
            } else {
                if track == nil { track = found.track }
                track?.frames.append(Array(frame))
            }
            offset += found.length
        }
        guard let track else { return nil }
        self = track
    }

    private init(codec: Codec, sampleRate: Int, channels: Int, samplesPerFrame: Int) {
        self.codec = codec
        self.sampleRate = sampleRate
        self.channels = channels
        self.samplesPerFrame = samplesPerFrame
    }

    private struct Frame {
        let track: AudioTrack
        let length: Int
        /// Header bytes that don't belong in the MP4 sample.
        var skip = 0
        var dependent = false
    }

    private static func adts(_ h: [UInt8]) -> Frame? {
        let rates = [96_000, 88_200, 64_000, 48_000, 44_100, 32_000, 24_000, 22_050, 16_000]
        guard h[0] == 0xFF, h[1] & 0xF0 == 0xF0 else { return nil }
        let length = Int(h[3] & 3) << 11 | Int(h[4]) << 3 | Int(h[5] >> 5)
        let skip = h[1] & 1 == 1 ? 7 : 9
        let object = (h[2] >> 6) + 1, rate = h[2] >> 2 & 0x0F
        let channels = (h[2] & 1) << 2 | h[3] >> 6
        guard length > skip, Int(rate) < rates.count else { return nil }
        let track = AudioTrack(
            codec: .aac(config: [object << 3 | rate >> 1, rate << 7 | channels << 3]),
            sampleRate: rates[Int(rate)], channels: Int(channels), samplesPerFrame: 1024
        )
        return Frame(track: track, length: length, skip: skip)
    }

    /// AC-3 and E-AC-3 share a sync word; the stream version says which this is.
    private static func dolby(_ h: [UInt8]) -> Frame? {
        guard h.count >= 7, h[0] == 0x0B, h[1] == 0x77 else { return nil }
        let version = h[5] >> 3
        return version <= 10 ? ac3(h) : version <= 16 ? eac3(h) : nil
    }

    private static let dolbyRates = [48_000, 44_100, 32_000]
    private static let dolbyChannels = [2, 1, 2, 3, 3, 4, 4, 5]

    private static func ac3(_ h: [UInt8]) -> Frame? {
        let bitRates = [32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 384, 448, 512, 576, 640]
        let rate = Int(h[4] >> 6), size = Int(h[4] & 0x3F)
        guard rate < 3, size / 2 < bitRates.count else { return nil }
        let words = bitRates[size / 2] * 96_000 / dolbyRates[rate] + (rate == 1 ? size & 1 : 0)
        let version = Int(h[5] >> 3), mode = Int(h[5] & 7), channelMode = Int(h[6] >> 5)
        // Optional mix levels sit between the channel mode and the subwoofer flag.
        var bit = 3
        if channelMode & 1 == 1, channelMode != 1 { bit += 2 }
        if channelMode & 4 != 0 { bit += 2 }
        if channelMode == 2 { bit += 2 }
        let subwoofer = Int(h[6] >> (7 - bit)) & 1
        var bits = BitWriter()
        for (value, width) in [(rate, 2), (version, 5), (mode, 3), (channelMode, 3), (subwoofer, 1), (size / 2, 5), (0, 5)] {
            bits.write(value, width)
        }
        let track = AudioTrack(
            codec: .ac3(descriptor: bits.bytes), sampleRate: dolbyRates[rate],
            channels: dolbyChannels[channelMode] + subwoofer, samplesPerFrame: 1536
        )
        return Frame(track: track, length: words * 2)
    }

    private static func eac3(_ h: [UInt8]) -> Frame? {
        let length = (Int(h[2] & 7) << 8 | Int(h[3])) * 2 + 2
        let rate = Int(h[4] >> 6), blocks = [1, 2, 3, 6][Int(h[4] >> 4 & 3)]
        // A rate code of 3 means a half rate, which broadcast streams don't use.
        guard rate < 3, length > 6 else { return nil }
        let channelMode = Int(h[4] >> 1 & 7), subwoofer = Int(h[4] & 1)
        let samples = blocks * 256
        let kilobits = length * 8 * dolbyRates[rate] / samples / 1000
        var bits = BitWriter()
        // data_rate, one independent substream, then its description.
        for (value, width) in [(kilobits, 13), (0, 3), (rate, 2), (Int(h[5] >> 3), 5), (0, 1), (0, 1), (0, 3),
                               (channelMode, 3), (subwoofer, 1), (0, 3), (0, 4), (0, 1)] {
            bits.write(value, width)
        }
        let track = AudioTrack(
            codec: .eac3(descriptor: bits.bytes), sampleRate: dolbyRates[rate],
            channels: dolbyChannels[channelMode] + subwoofer, samplesPerFrame: samples
        )
        return Frame(track: track, length: length, dependent: h[2] >> 6 == 1)
    }
}

private struct BitWriter {
    private(set) var bytes: [UInt8] = []
    private var count = 0

    mutating func write(_ value: Int, _ width: Int) {
        for shift in stride(from: width - 1, through: 0, by: -1) {
            if count % 8 == 0 { bytes.append(0) }
            bytes[bytes.count - 1] |= UInt8(value >> shift & 1) << (7 - count % 8)
            count += 1
        }
    }
}
