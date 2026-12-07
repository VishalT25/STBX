import SwiftUI

/// The one source of the theme colour. The theme store writes it; the tab shell is keyed on it,
/// so every view re-reads it when it changes. (`Theme.accent` ignores the user's choice.)
@MainActor
enum Theme {
    static var accent = AccentPreset.bordeaux.color

    /// Backing for anything without artwork: the accent, deepened.
    static var placeholder: LinearGradient {
        LinearGradient(
            colors: [accent.mix(with: .black, by: 0.55), accent.mix(with: .black, by: 0.85)],
            startPoint: .topLeading,
            endPoint: .bottomTrailing
        )
    }
}
