import SwiftUI

/// The STBX mark: the desktop app icon's TV glyph on its rose-to-bordeaux badge, drawn as
/// vectors so it stays sharp at toolbar size, in the user's theme colour.
struct STBXMark: View {
    var body: some View {
        RoundedRectangle(cornerRadius: 6, style: .continuous)
            .fill(Theme.accent.gradient)
            .overlay {
                TVGlyph()
                    .fill(.white, style: FillStyle(eoFill: true))
                    .padding(4)
            }
            .aspectRatio(1, contentMode: .fit)
            .accessibilityHidden(true)
    }
}

/// The 24-unit TV path from the desktop icon (`app-icon.svg`, `StbxLogo.tsx`).
struct TVGlyph: Shape {
    func path(in rect: CGRect) -> Path {
        let u = min(rect.width, rect.height) / 24
        let o = CGPoint(x: rect.midX - 12 * u, y: rect.midY - 12 * u)
        func r(_ x: CGFloat, _ y: CGFloat, _ w: CGFloat, _ h: CGFloat) -> CGRect {
            CGRect(x: o.x + x * u, y: o.y + y * u, width: w * u, height: h * u)
        }
        var p = Path()
        p.addRoundedRect(in: r(4, 3, 16, 14), cornerSize: CGSize(width: 2 * u, height: 2 * u), style: .continuous)
        p.addRect(r(6, 5, 12, 10))
        p.addRect(r(4, 19, 16, 2))
        return p
    }
}

/// The mark and wordmark, top left on every top-level screen. Not a control, so on iOS 26 it
/// opts out of the toolbar's glass capsule.
struct STBXBrandToolbarItem: ToolbarContent {
    var body: some ToolbarContent {
        if #available(iOS 26.0, *) {
            item.sharedBackgroundVisibility(.hidden)
        } else {
            item
        }
    }

    private var item: some ToolbarContent {
        ToolbarItem(placement: .topBarLeading) {
            HStack(spacing: 7) {
                STBXMark()
                    .frame(width: 26, height: 26)
                Text("STBX")
                    .stbxFont(.headline, weight: .bold)
            }
            .fixedSize()
            .accessibilityElement(children: .ignore)
            .accessibilityLabel("STBX")
        }
    }
}
