import AudioToolbox
import CMiniMP3
import Foundation

/// Rewrites an MPEG transport stream so its MPEG audio (MP1/MP2), which Apple's player refuses
/// over HLS, becomes AAC. Video packets pass through byte for byte; only the audio track and
/// the programme table that names it change.
///
/// Stateful so that consecutive HLS segments join without clicks: encoder priming and partial
/// frames carry over. A jump in timestamps (a seek) starts afresh. Not thread-safe.
public final class MPEGAudioConverter {
    private static let packetSize = 188
    private static let aacPriming = 2112
    private static let framesPerPES = 6

    private var tablePID: Int?
    private var audioPID: Int?

    private var decoder: OpaquePointer?
    private var encoder: AudioConverterRef?
    private var format: MPEGFrame?
    private var compressed = [UInt8]()
    private var pcm = [Int16]()
    private var startPTS: Int64?
    private var samplesIn = 0
    private var samplesOut = 0
    private var continuity: UInt8 = 0

    public init() {}
    deinit { disposeCodecs() }

    public func convert(_ segment: Data) -> Data {
        let input = [UInt8](segment)
        var output = [UInt8]()
        output.reserveCapacity(input.count + input.count / 16)
        var pes = [UInt8]()

        for start in stride(from: 0, through: input.count - Self.packetSize, by: Self.packetSize) {
            let packet = Array(input[start ..< start + Self.packetSize])
            guard packet[0] == 0x47 else { return segment }   // not a transport stream
            let pid = Int(packet[1] & 0x1F) << 8 | Int(packet[2])
            let startsUnit = packet[1] & 0x40 != 0

            if pid == 0, startsUnit {
                tablePID = Self.programTablePID(packet)
                output += packet
            } else if pid == tablePID, startsUnit {
                output += rewriteProgramTable(packet)
            } else if pid == audioPID {
                if startsUnit {
                    flush(&pes, into: &output)
                }
                if let offset = Self.payloadOffset(packet) {
                    pes += packet[offset...]
                }
            } else {
                output += packet
            }
        }
        flush(&pes, into: &output)
        return Data(output)
    }

    // MARK: - Tables

    private static func payloadOffset(_ packet: [UInt8]) -> Int? {
        guard packet[3] & 0x10 != 0 else { return nil }
        let offset = packet[3] & 0x20 != 0 ? 5 + Int(packet[4]) : 4
        return offset < packetSize ? offset : nil
    }

    /// Start of a PSI section: past the pointer field.
    private static func sectionStart(_ packet: [UInt8]) -> Int? {
        guard let offset = payloadOffset(packet) else { return nil }
        let start = offset + 1 + Int(packet[offset])
        return start + 12 < packetSize ? start : nil
    }

    private static func programTablePID(_ packet: [UInt8]) -> Int? {
        guard let s = sectionStart(packet) else { return nil }
        return Int(packet[s + 10] & 0x1F) << 8 | Int(packet[s + 11])
    }

    /// Finds the MPEG audio stream and relabels it as AAC (ADTS), fixing the checksum.
    private func rewriteProgramTable(_ packet: [UInt8]) -> [UInt8] {
        var packet = packet
        guard let s = Self.sectionStart(packet) else { return packet }
        let length = Int(packet[s + 1] & 0x0F) << 8 | Int(packet[s + 2])
        let end = s + 3 + length - 4
        guard end + 4 <= Self.packetSize else { return packet }
        var entry = s + 12 + (Int(packet[s + 10] & 0x0F) << 8 | Int(packet[s + 11]))
        var changed = false
        while entry + 5 <= end {
            if packet[entry] == 0x03 || packet[entry] == 0x04 {
                audioPID = Int(packet[entry + 1] & 0x1F) << 8 | Int(packet[entry + 2])
                packet[entry] = 0x0F
                changed = true
            }
            entry += 5 + (Int(packet[entry + 3] & 0x0F) << 8 | Int(packet[entry + 4]))
        }
        if changed {
            let crc = Self.crc32(packet[s ..< end])
            for i in 0..<4 { packet[end + i] = UInt8(truncatingIfNeeded: crc >> (24 - 8 * i)) }
        }
        return packet
    }

    private static func crc32(_ bytes: ArraySlice<UInt8>) -> UInt32 {
        bytes.reduce(UInt32.max) { crc, byte in
            (0..<8).reduce(crc ^ UInt32(byte) << 24) { c, _ in
                c & 0x8000_0000 != 0 ? (c << 1) ^ 0x04C1_1DB7 : c << 1
            }
        }
    }

    // MARK: - Audio

    private func flush(_ pes: inout [UInt8], into output: inout [UInt8]) {
        defer { pes.removeAll(keepingCapacity: true) }
        guard pes.count > 9, pes[0] == 0, pes[1] == 0, pes[2] == 1 else { return }
        let payloadStart = 9 + Int(pes[8])
        guard payloadStart < pes.count else { return }

        if pes[7] & 0x80 != 0, pes.count > 13 {
            var pts = Int64(pes[9] >> 1 & 0x07) << 30
            pts |= Int64(pes[10]) << 22 | Int64(pes[11] >> 1) << 15
            pts |= Int64(pes[12]) << 7 | Int64(pes[13] >> 1)
            synchronise(to: pts)
        }
        compressed += pes[payloadStart...]
        decodeFrames()
        encodeFrames(into: &output)
    }

    /// Keeps the running clock, or restarts when this audio doesn't follow the last.
    private func synchronise(to pts: Int64) {
        if let startPTS, let format {
            let buffered = Int64(compressed.count / max(format.length, 1) * format.samples)
            let expected = startPTS + (Int64(samplesIn) + buffered) * 90_000 / Int64(format.sampleRate)
            if abs(pts - expected) < 45_000 {
                // Hold sound to the source clock in both directions, so errors never pile up:
                // silence where damaged frames were dropped, trim where we have run long.
                let missing = Int((pts - expected) * Int64(format.sampleRate) / 90_000)
                if missing >= format.samples {
                    pcm += repeatElement(0, count: missing * format.channels)
                    samplesIn += missing
                } else if missing <= -format.samples {
                    let extra = min(-missing, pcm.count / format.channels)
                    pcm.removeLast(extra * format.channels)
                    samplesIn -= extra
                }
                return
            }
            disposeCodecs()
        }
        startPTS = pts
    }

    private func disposeCodecs() {
        decoder.map { stbx_mpeg_destroy($0) }
        encoder.map { _ = AudioConverterDispose($0) }
        decoder = nil
        encoder = nil
        format = nil
        compressed = []
        pcm = []
        samplesIn = 0
        samplesOut = 0
    }

    /// Decodes only frames that are followed, exactly where they should be, by another of the
    /// same shape. Segment boundaries cut frames in half, and decoding such a fragment glued to
    /// whatever follows produces a full-volume bang.
    private func decodeFrames() {
        var offset = 0
        while offset + 4 <= compressed.count {
            guard let frame = MPEGFrame(compressed[offset ..< offset + 4]), format.map(frame.matches) ?? true else {
                offset += 1   // resynchronise
                continue
            }
            let next = offset + frame.length
            guard next + 4 <= compressed.count else { break }   // wait for the following header
            guard let following = MPEGFrame(compressed[next ..< next + 4]), frame.matches(following) else {
                offset += 1
                continue
            }
            if decoder == nil {
                format = frame
                decoder = stbx_mpeg_create()
                makeEncoder(frame)
            }
            if let decoder {
                var samples = [Int16](repeating: 0, count: 2304)
                let count = compressed.withUnsafeBufferPointer { bytes in
                    stbx_mpeg_decode(decoder, bytes.baseAddress! + offset, Int32(frame.length), &samples)
                }
                pcm += samples[0 ..< Int(count) * frame.channels]
                samplesIn += Int(count)
            }
            offset += frame.length
        }
        compressed.removeFirst(offset)
    }

    private func encodeFrames(into output: inout [UInt8]) {
        guard let encoder, let format, let startPTS else { return }
        let perFrame = 1024 * format.channels
        var consumed = 0
        var adts = [UInt8]()
        var frames = 0
        var pts: Int64 = 0

        func emit() {
            guard frames > 0 else { return }
            output += packetise(adts, pts: pts)
            adts.removeAll(keepingCapacity: true)
            frames = 0
        }

        while pcm.count - consumed >= perFrame {
            let chunk = pcm[consumed ..< consumed + perFrame].withUnsafeBytes { Array($0) }
            consumed += perFrame
            let aac = Self.run(
                encoder,
                input: chunk,
                packets: 1024,
                channels: format.channels,
                outputPackets: 1,
                outputBytes: 4096
            )
            guard !aac.isEmpty else { continue }   // encoder still priming
            if frames == 0 {
                let sample = Int64(samplesOut - Self.aacPriming)
                pts = max(0, startPTS + sample * 90_000 / Int64(format.sampleRate))
            }
            adts += Self.adtsHeader(length: aac.count, format: format) + aac
            samplesOut += 1024
            frames += 1
            if frames == Self.framesPerPES { emit() }
        }
        emit()
        pcm.removeFirst(consumed)
    }

    private func makeEncoder(_ frame: MPEGFrame) {
        let channels = UInt32(frame.channels)
        var linear = AudioStreamBasicDescription(
            mSampleRate: Float64(frame.sampleRate), mFormatID: kAudioFormatLinearPCM,
            mFormatFlags: kAudioFormatFlagIsSignedInteger | kAudioFormatFlagIsPacked,
            mBytesPerPacket: 2 * channels, mFramesPerPacket: 1, mBytesPerFrame: 2 * channels,
            mChannelsPerFrame: channels, mBitsPerChannel: 16, mReserved: 0
        )
        var aac = AudioStreamBasicDescription(
            mSampleRate: Float64(frame.sampleRate), mFormatID: kAudioFormatMPEG4AAC, mFormatFlags: 0,
            mBytesPerPacket: 0, mFramesPerPacket: 1024, mBytesPerFrame: 0,
            mChannelsPerFrame: channels, mBitsPerChannel: 0, mReserved: 0
        )
        AudioConverterNew(&linear, &aac, &encoder)
        if let encoder {
            var bitRate = UInt32(96_000 * channels)
            AudioConverterSetProperty(encoder, kAudioConverterEncodeBitRate, UInt32(MemoryLayout<UInt32>.size), &bitRate)
        }
    }

    private final class Feed {
        let bytes: UnsafeMutableRawBufferPointer
        let packets: UInt32
        let channels: UInt32
        let description: UnsafeMutablePointer<AudioStreamPacketDescription>
        var used = false

        init(_ input: [UInt8], packets: UInt32, channels: Int) {
            bytes = .allocate(byteCount: input.count, alignment: 2)
            bytes.copyBytes(from: input)
            self.packets = packets
            self.channels = UInt32(channels)
            description = .allocate(capacity: 1)
            description.initialize(to: .init(mStartOffset: 0, mVariableFramesInPacket: 0, mDataByteSize: UInt32(input.count)))
        }

        deinit {
            bytes.deallocate()
            description.deallocate()
        }
    }

    /// Pushes PCM through the AAC encoder and returns whatever it produced.
    private static func run(
        _ converter: AudioConverterRef,
        input: [UInt8],
        packets: UInt32,
        channels: Int,
        outputPackets: UInt32,
        outputBytes: Int
    ) -> [UInt8] {
        let feed = Feed(input, packets: packets, channels: channels)
        var output = [UInt8](repeating: 0, count: outputBytes)
        var count = outputPackets
        var written = 0
        var outputDescription = AudioStreamPacketDescription()

        output.withUnsafeMutableBytes { raw in
            var list = AudioBufferList(
                mNumberBuffers: 1,
                mBuffers: AudioBuffer(mNumberChannels: UInt32(channels), mDataByteSize: UInt32(raw.count), mData: raw.baseAddress)
            )
            let status = AudioConverterFillComplexBuffer(converter, { _, ioPackets, ioData, outDescription, context in
                let feed = Unmanaged<Feed>.fromOpaque(context!).takeUnretainedValue()
                guard !feed.used else {
                    ioPackets.pointee = 0
                    return 1   // "no more for now": the converter keeps its state
                }
                feed.used = true
                ioPackets.pointee = feed.packets
                ioData.pointee.mNumberBuffers = 1
                ioData.pointee.mBuffers = AudioBuffer(
                    mNumberChannels: feed.channels,
                    mDataByteSize: UInt32(feed.bytes.count),
                    mData: feed.bytes.baseAddress
                )
                outDescription?.pointee = feed.description
                return noErr
            }, Unmanaged.passUnretained(feed).toOpaque(), &count, &list, &outputDescription)
            if status == noErr || status == 1, count > 0 {
                written = Int(list.mBuffers.mDataByteSize)
            }
        }
        return Array(output.prefix(written))
    }

    // MARK: - Packaging

    private static func adtsHeader(length: Int, format: MPEGFrame) -> [UInt8] {
        let rates = [96_000, 88_200, 64_000, 48_000, 44_100, 32_000, 24_000, 22_050, 16_000]
        let rate = UInt8(rates.firstIndex(of: format.sampleRate) ?? 3)
        let channels = UInt8(format.channels)
        let total = length + 7
        return [
            0xFF, 0xF1,
            0x40 | rate << 2 | channels >> 2,   // AAC-LC
            (channels & 3) << 6 | UInt8(total >> 11),
            UInt8(truncatingIfNeeded: total >> 3),
            UInt8(total & 7) << 5 | 0x1F,
            0xFC
        ]
    }

    /// One PES carrying `adts`, cut into transport packets.
    private func packetise(_ adts: [UInt8], pts: Int64) -> [UInt8] {
        let length = adts.count + 8
        var pes: [UInt8] = [0, 0, 1, 0xC0, UInt8(length >> 8), UInt8(length & 0xFF), 0x80, 0x80, 5]
        pes += [
            UInt8(0x21 | (pts >> 29 & 0x0E)),
            UInt8(pts >> 22 & 0xFF),
            UInt8(pts >> 14 & 0xFE | 1),
            UInt8(pts >> 7 & 0xFF),
            UInt8(pts << 1 & 0xFE | 1)
        ]
        pes += adts

        guard let pid = audioPID else { return [] }
        var out = [UInt8]()
        var offset = 0
        while offset < pes.count {
            let remaining = pes.count - offset
            let start: UInt8 = offset == 0 ? 0x40 : 0
            let stuffing = max(0, 184 - remaining)
            out += [0x47, start | UInt8(pid >> 8), UInt8(pid & 0xFF), (stuffing > 0 ? 0x30 : 0x10) | continuity]
            if stuffing > 0 {
                out.append(UInt8(stuffing - 1))
                if stuffing > 1 {
                    out.append(0)
                    out += repeatElement(0xFF, count: stuffing - 2)
                }
            }
            let take = min(remaining, 184 - stuffing)
            out += pes[offset ..< offset + take]
            offset += take
            continuity = (continuity + 1) & 0x0F
        }
        return out
    }
}

/// An MPEG-1/2 Layer II frame header.
private struct MPEGFrame {
    let sampleRate: Int
    let channels: Int
    let length: Int
    let bitrate: Int
    let samples = 1152

    /// Same stream: only the one-byte padding may differ.
    func matches(_ other: MPEGFrame) -> Bool {
        sampleRate == other.sampleRate && channels == other.channels && bitrate == other.bitrate
    }

    init?(_ header: ArraySlice<UInt8>) {
        let h = Array(header)
        // Sync word, then version (3 = MPEG-1, 2 = MPEG-2) and layer (2 = Layer II).
        guard h[0] == 0xFF, h[1] & 0xE0 == 0xE0, h[1] >> 1 & 3 == 2 else { return nil }
        let version = h[1] >> 3 & 3
        let bitrateIndex = Int(h[2] >> 4)
        let rateIndex = Int(h[2] >> 2 & 3)
        guard version >= 2, (1...14).contains(bitrateIndex), rateIndex < 3 else { return nil }
        let bitrates = version == 3
            ? [0, 32, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320, 384]
            : [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160]
        sampleRate = (version == 3 ? [44_100, 48_000, 32_000] : [22_050, 24_000, 16_000])[rateIndex]
        channels = h[3] >> 6 == 3 ? 1 : 2
        bitrate = bitrates[bitrateIndex]
        length = 144_000 * bitrate / sampleRate + Int(h[2] >> 1 & 1)
    }
}
