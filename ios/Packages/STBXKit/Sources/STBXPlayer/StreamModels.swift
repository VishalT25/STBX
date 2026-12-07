import Foundation

public enum AspectRatioMode: String, Codable, CaseIterable, Sendable {
    case fit = "16:9"
    case cover = "Cover"
    case fill = "Fill"
    case ratio4x3 = "4:3"
}

public enum BufferMode: String, Codable, CaseIterable, Sendable {
    case lowLatency = "low-latency"
    case balanced = "balanced"
    case deepBuffer = "deep-buffer"

    public var preferredForwardBufferDuration: TimeInterval {
        switch self {
        case .lowLatency: return 1.5
        case .balanced: return 5.0
        case .deepBuffer: return 15.0
        }
    }
}

public struct PlayerTelemetry: Sendable, Equatable {
    public var bufferDurationSec: Double = 0
    public var bitrateMbps: Double = 0
    public var resolutionLabel: String = "—"
    public var droppedFrames: Int = 0
    public var liveLagSec: Double = 0
    public var engineLabel: String = "AVPlayer"

    public init() {}
}

public enum SubtitleState: Equatable, Sendable {
    case off
    case loading
    case on(String)
    case failed(String)
}
