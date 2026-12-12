import SwiftUI
import UIKit

/// Tints the tab bar's detached Search button, which UIKit offers no setting for: a colour
/// layer inside the button, under its icon, so the system glass shows through it and it shrinks
/// with the button. (A second glass view here tore apart while the bar collapsed.)
/// Found by view class name; if a future iOS renames it, the button is simply untinted.
@available(iOS 26.0, *)
struct SearchGlassTint: UIViewRepresentable {
    let color: UIColor
    let trigger: Trigger

    struct Trigger: Equatable {
        let tab: STBXTab
        let settingsShown: Bool
    }

    private static let tag = 0x57B_5EA

    func makeUIView(context: Context) -> UIView {
        let view = UIView()
        view.isUserInteractionEnabled = false
        return view
    }

    func updateUIView(_ uiView: UIView, context: Context) {
        let color = color.withAlphaComponent(0.65)
        // Straight away, so a theme change shows at once; then again as the bar settles, since
        // it restyles its buttons after a change and may not exist yet on first launch.
        if let window = uiView.window { _ = Self.apply(color, in: window, inButton: false) }
        Task { @MainActor [weak uiView] in
            // The whole two seconds: a rebuilt bar can restyle well after it first appears.
            for _ in 0..<20 {
                try? await Task.sleep(for: .milliseconds(100))
                if let window = uiView?.window { _ = Self.apply(color, in: window, inButton: false) }
            }
        }
    }

    private static func apply(_ color: UIColor, in view: UIView, inButton: Bool) -> Bool {
        let name = String(describing: type(of: view))
        let inside = inButton || name.contains("TabBarAuxiliaryView")
        var applied = false
        if inside && name.contains("PlatterView") {
            let layer = view.viewWithTag(tag) ?? {
                let new = UIView(frame: view.bounds)
                new.tag = tag
                new.autoresizingMask = [.flexibleWidth, .flexibleHeight]
                new.isUserInteractionEnabled = false
                view.insertSubview(new, at: 0)
                return new
            }()
            layer.backgroundColor = color
            // Stays round when the bar is resized, as on rotation.
            layer.cornerConfiguration = .capsule()
            applied = true
        }
        for subview in view.subviews where subview.tag != tag {
            applied = apply(color, in: subview, inButton: inside) || applied
        }
        return applied
    }
}
