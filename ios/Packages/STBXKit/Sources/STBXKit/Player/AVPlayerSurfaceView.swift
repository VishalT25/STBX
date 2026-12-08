import AVFoundation
import AVKit
import SwiftUI

struct AVPlayerSurfaceView: UIViewRepresentable {
    let player: AVPlayer?
    let aspectRatio: AspectRatioMode
    let onLayerReady: (AVPlayerLayer) -> Void

    func makeUIView(context: Context) -> PlayerContainerUIView {
        let view = PlayerContainerUIView()
        view.backgroundColor = .black
        view.playerLayer.player = player
        view.playerLayer.videoGravity = gravity(for: aspectRatio)
        onLayerReady(view.playerLayer)
        return view
    }

    func updateUIView(_ uiView: PlayerContainerUIView, context: Context) {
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

final class PlayerContainerUIView: UIView {
    override class var layerClass: AnyClass {
        AVPlayerLayer.self
    }

    var playerLayer: AVPlayerLayer {
        layer as! AVPlayerLayer
    }
}

struct AirPlayRoutePicker: UIViewRepresentable {
    let tint: UIColor

    func makeUIView(context: Context) -> AVRoutePickerView {
        let picker = AVRoutePickerView()
        picker.tintColor = .white
        picker.activeTintColor = tint
        picker.prioritizesVideoDevices = true
        return picker
    }

    func updateUIView(_ uiView: AVRoutePickerView, context: Context) {}
}
