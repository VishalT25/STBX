import AVFoundation
import SwiftUI

/// Launch splash, matching the desktop client's `SplashScreen.tsx`: accent bloom behind the
/// TV mark and tracked wordmark on #070609, the startup bell once, 1.5 s hold, 0.4 s fade.
/// Tap to skip.
struct SplashView: View {
    let accent: Color
    let onFinished: () -> Void

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.stbxFontPairing) private var pairing
    @State private var glowPhase = 0
    @State private var markVisible = false
    @State private var isLeaving = false
    @State private var bell = StartupBell()

    /// cubic-bezier(0.16, 1, 0.3, 1), the desktop curve.
    private static let ease = Animation.timingCurve(0.16, 1, 0.3, 1, duration: 0.7)

    var body: some View {
        // The glow is an overlay so its 450 pt width never widens the layout on a 402 pt phone.
        Color(red: 7 / 255, green: 6 / 255, blue: 9 / 255)
            .overlay {
                Ellipse()
                    .fill(accent.opacity(0.25))
                    .frame(width: 450, height: 300)
                    .blur(radius: 100)
                    .opacity([0, 0.35, 0.25][glowPhase])
                    .scaleEffect(reduceMotion ? 1 : [0.8, 1.15, 1.05][glowPhase])
            }
            .overlay {
            VStack(spacing: 16) {
                TVGlyph()
                    .fill(accent, style: FillStyle(eoFill: true))
                    .frame(width: 72, height: 72)
                    .shadow(color: accent.opacity(0.35), radius: 16, y: 8)

                Text("STBX")
                    .font(STBXTypography.font(.title, weight: .bold, pairing: pairing))
                    .tracking(7)
                    .foregroundStyle(.white)
            }
            .opacity(markVisible ? 1 : 0)
            .scaleEffect(markVisible || reduceMotion ? 1 : 0.94)
            }
        .ignoresSafeArea()
        .opacity(isLeaving ? 0 : 1)
        .contentShape(Rectangle())
        .onTapGesture { leave(after: .zero, fade: 0.18) }
        .accessibilityElement(children: .ignore)
        .accessibilityLabel("STBX")
        .task {
            bell.play()
            withAnimation(Self.ease) { markVisible = true }
            withAnimation(.easeOut(duration: 0.75)) { glowPhase = 1 }
            try? await Task.sleep(for: .seconds(0.75))
            withAnimation(.easeOut(duration: 0.75)) { glowPhase = 2 }
            leave(after: .seconds(0.75), fade: 0.4)
        }
    }

    private func leave(after delay: Duration, fade: Double) {
        Task {
            try? await Task.sleep(for: delay)
            guard !isLeaving else { return }
            withAnimation(.timingCurve(0.16, 1, 0.3, 1, duration: fade)) { isLeaving = true }
            try? await Task.sleep(for: .seconds(fade))
            onFinished()
        }
    }
}


/// The startup bell, once per launch. Ambient session: mixes with the user's music and
/// respects the silent switch, like any system sound.
@MainActor
@Observable
private final class StartupBell {
    @ObservationIgnored private var player: AVAudioPlayer?
    @ObservationIgnored private static var hasPlayed = false

    func play() {
        guard !Self.hasPlayed,
              let url = Bundle.module.url(forResource: "startup", withExtension: "mp3") else { return }
        Self.hasPlayed = true
        try? AVAudioSession.sharedInstance().setCategory(.ambient)
        player = try? AVAudioPlayer(contentsOf: url)
        player?.volume = 0.75
        player?.play()
    }
}
