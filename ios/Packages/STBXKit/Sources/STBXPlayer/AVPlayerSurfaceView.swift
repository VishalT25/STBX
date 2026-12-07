import AVFoundation
import AVKit
import SwiftUI

public struct AVPlayerSurfaceView: UIViewRepresentable {
    public let player: AVPlayer?
    public let aspectRatio: AspectRatioMode
    public let onLayerReady: (AVPlayerLayer) -> Void

    public init(
        player: AVPlayer?,
        aspectRatio: AspectRatioMode,
        onLayerReady: @escaping (AVPlayerLayer) -> Void
    ) {
        self.player = player
        self.aspectRatio = aspectRatio
        self.onLayerReady = onLayerReady
    }

    public func makeUIView(context: Context) -> PlayerContainerUIView {
        let view = PlayerContainerUIView()
        view.backgroundColor = .black
        view.playerLayer.player = player
        view.playerLayer.videoGravity = gravity(for: aspectRatio)
        onLayerReady(view.playerLayer)
        return view
    }

    public func updateUIView(_ uiView: PlayerContainerUIView, context: Context) {
        if uiView.playerLayer.player !== player {
            uiView.playerLayer.player = player
        }
        let g = gravity(for: aspectRatio)
        if uiView.playerLayer.videoGravity != g { uiView.playerLayer.videoGravity = g }
    }

    private func gravity(for mode: AspectRatioMode) -> AVLayerVideoGravity {
        switch mode {
        case .fit, .ratio4x3:
            return .resizeAspect
        case .cover:
            return .resizeAspectFill
        case .fill:
            return .resize
        }
    }
}

public final class PlayerContainerUIView: UIView {
    public override class var layerClass: AnyClass {
        AVPlayerLayer.self
    }

    public var playerLayer: AVPlayerLayer {
        layer as! AVPlayerLayer
    }
}

public struct AirPlayRoutePicker: UIViewRepresentable {
    private let tint: UIColor

    public init(tint: UIColor) {
        self.tint = tint
    }

    public func makeUIView(context: Context) -> AVRoutePickerView {
        let picker = AVRoutePickerView()
        picker.tintColor = .white
        picker.activeTintColor = tint
        picker.prioritizesVideoDevices = true
        return picker
    }

    public func updateUIView(_ uiView: AVRoutePickerView, context: Context) {}
}
