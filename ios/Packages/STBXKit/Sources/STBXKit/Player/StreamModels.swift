import Foundation

enum AspectRatioMode: String, Codable, CaseIterable, Sendable {
    case fit = "16:9"
    case cover = "Cover"
    case fill = "Fill"
    case ratio4x3 = "4:3"
}

enum BufferMode: String, Codable, CaseIterable, Sendable {
    case lowLatency = "low-latency"
    case balanced = "balanced"
    case deepBuffer = "deep-buffer"

    var preferredForwardBufferDuration: TimeInterval {
        switch self {
        case .lowLatency: return 1.5
        case .balanced: return 5.0
        case .deepBuffer: return 15.0
        }
    }
}

struct PlayerTelemetry: Sendable, Equatable {
    var bufferDurationSec: Double = 0
    var bitrateMbps: Double = 0
    var resolutionLabel: String = "—"
    var droppedFrames: Int = 0
    var liveLagSec: Double = 0
    var engineLabel: String = "AVPlayer"
}

enum PlaybackPhase: Equatable, Sendable {
    case loading
    case ready
    case failed(String)
}

enum SubtitleState: Equatable, Sendable {
    case off
    case loading
    case on(String)
    case failed(String)
}
