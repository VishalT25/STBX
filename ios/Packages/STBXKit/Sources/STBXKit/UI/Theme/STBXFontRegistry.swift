import CoreText
import Foundation
import SwiftUI
import UIKit

// MARK: - Font pairings

enum FontPairing: String, CaseIterable, Identifiable, Sendable {
    case bricolageHanken = "bricolage-hanken"
    case geist = "geist"
    case inter = "inter"
    case system = "system"

    var id: String { rawValue }

    var label: String {
        switch self {
        case .bricolageHanken: return "Bricolage"
        case .geist: return "Geist"
        case .inter: return "Inter"
        case .system: return "San Francisco"
        }
    }

    var detail: String {
        switch self {
        case .bricolageHanken: return "Bricolage Grotesque with Hanken Grotesk"
        case .geist: return "Geist with Geist Mono"
        case .inter: return "Inter throughout"
        case .system: return "Apple system font"
        }
    }

    var heading: STBXFace {
        switch self {
        case .bricolageHanken: return .variable(postScriptName: "BricolageGrotesque-96ptExtraBold", opticalSizing: true, width: 100)
        case .geist: return .geist
        case .inter: return .variable(postScriptName: "Inter-Regular", opticalSizing: true, width: nil)
        case .system: return .system
        }
    }

    var body: STBXFace {
        switch self {
        case .bricolageHanken: return .variable(postScriptName: "HankenGrotesk-Regular", opticalSizing: false, width: nil)
        case .geist: return .geist
        case .inter: return .variable(postScriptName: "Inter-Regular", opticalSizing: true, width: nil)
        case .system: return .system
        }
    }

    var mono: STBXFace {
        switch self {
        case .bricolageHanken, .geist: return .geistMono
        case .inter, .system: return .systemMono
        }
    }
}

/// How a typeface is resolved into a concrete UIFont.
enum STBXFace: Hashable {
    /// A variable font driven through its `wght` (and optionally `opsz` / `wdth`) axes.
    case variable(postScriptName: String, opticalSizing: Bool, width: Double?)
    case geist
    case geistMono
    case system
    case systemMono
}

// MARK: - Text roles

/// Semantic text roles. Each maps to a Dynamic Type style so every role scales with the
/// user's reading size, and to either the heading or body face of the active pairing.
enum STBXTextRole: Hashable, Sendable {
    /// Wordmark-scale type. One per screen at most.
    case hero
    case display
    case largeTitle
    case title
    case title2
    case title3
    case headline
    case body
    case callout
    case subheadline
    case footnote
    case caption
    case caption2
    /// Hardware data only: MAC addresses, serials, latency readouts.
    case mono
    /// Large hardware readout, e.g. the MAC on the device label.
    case monoTitle

    var textStyle: UIFont.TextStyle {
        switch self {
        case .hero, .display, .largeTitle: return .largeTitle
        case .title: return .title1
        case .title2, .monoTitle: return .title2
        case .title3: return .title3
        case .headline: return .headline
        case .body, .mono: return .body
        case .callout: return .callout
        case .subheadline: return .subheadline
        case .footnote: return .footnote
        case .caption: return .caption1
        case .caption2: return .caption2
        }
    }

    /// Point size at the default (Large) content size category.
    var baseSize: CGFloat {
        switch self {
        case .hero: return 68
        case .display: return 40
        case .largeTitle: return 34
        case .title: return 28
        case .title2: return 22
        case .title3: return 20
        case .headline, .body: return 17
        case .mono: return 16
        case .monoTitle: return 23
        case .callout: return 16
        case .subheadline: return 15
        case .footnote: return 13
        case .caption: return 12
        case .caption2: return 11
        }
    }

    var defaultWeight: Font.Weight {
        switch self {
        case .hero: return .heavy
        case .display, .largeTitle: return .bold
        case .title, .title2, .title3, .headline: return .semibold
        case .mono, .monoTitle: return .medium
        default: return .regular
        }
    }

    var usesHeadingFace: Bool {
        switch self {
        case .hero, .display, .largeTitle, .title, .title2, .title3: return true
        default: return false
        }
    }

    /// Tight tracking for large display sizes; zero elsewhere.
    var tracking: CGFloat {
        switch self {
        case .hero: return -2.4
        case .display: return -1.0
        case .largeTitle: return -0.6
        case .title: return -0.4
        case .title2, .title3: return -0.2
        default: return 0
        }
    }
}

// MARK: - Registry & resolution

@MainActor
enum STBXTypography {
    private static var didRegister = false
    private static var cache: [CacheKey: UIFont] = [:]

    private struct CacheKey: Hashable {
        let pairing: FontPairing
        let role: STBXTextRole
        let weight: CGFloat
        let category: String
    }

    static func registerBundledFonts() {
        guard !didRegister else { return }
        didRegister = true
        guard let urls = Bundle.module.urls(forResourcesWithExtension: "ttf", subdirectory: nil) else { return }
        for url in urls {
            CTFontManagerRegisterFontsForURL(url as CFURL, .process, nil)
        }
    }

    static func font(
        _ role: STBXTextRole,
        weight: Font.Weight? = nil,
        pairing: FontPairing,
        dynamicTypeSize: DynamicTypeSize = .large
    ) -> Font {
        Font(uiFont(role, weight: weight, pairing: pairing, category: UIContentSizeCategory(dynamicTypeSize)) as CTFont)
    }

    static func uiFont(
        _ role: STBXTextRole,
        weight: Font.Weight? = nil,
        pairing: FontPairing,
        category: UIContentSizeCategory = .large
    ) -> UIFont {
        registerBundledFonts()
        let w = (weight ?? role.defaultWeight).uiWeight
        let key = CacheKey(pairing: pairing, role: role, weight: w.rawValue, category: category.rawValue)
        if let cached = cache[key] { return cached }

        let face: STBXFace = (role == .mono || role == .monoTitle) ? pairing.mono : (role.usesHeadingFace ? pairing.heading : pairing.body)
        let base = makeFont(face: face, size: role.baseSize, weight: w)
        let traits = UITraitCollection(preferredContentSizeCategory: category)
        let scaled = UIFontMetrics(forTextStyle: role.textStyle).scaledFont(for: base, compatibleWith: traits)
        cache[key] = scaled
        return scaled
    }

    private static func makeFont(face: STBXFace, size: CGFloat, weight: UIFont.Weight) -> UIFont {
        switch face {
        case .system:
            return .systemFont(ofSize: size, weight: weight)
        case .systemMono:
            return .monospacedSystemFont(ofSize: size, weight: weight)
        case .geist:
            return staticFont(prefix: "Geist", size: size, weight: weight)
                ?? .systemFont(ofSize: size, weight: weight)
        case .geistMono:
            return staticFont(prefix: "GeistMono", size: size, weight: weight)
                ?? .monospacedSystemFont(ofSize: size, weight: weight)
        case let .variable(postScriptName, opticalSizing, width):
            guard UIFont(name: postScriptName, size: size) != nil else {
                return .systemFont(ofSize: size, weight: weight)
            }
            var axes: [UInt32: Double] = [AxisTag.wght: weight.cssWeight]
            if opticalSizing { axes[AxisTag.opsz] = Double(size) }
            if let width { axes[AxisTag.wdth] = width }
            let descriptor = UIFontDescriptor(name: postScriptName, size: size)
                .addingAttributes([UIFontDescriptor.AttributeName(rawValue: kCTFontVariationAttribute as String): axes])
            return UIFont(descriptor: descriptor, size: size)
        }
    }

    /// Geist ships as static instances; snap to the closest one available.
    private static func staticFont(prefix: String, size: CGFloat, weight: UIFont.Weight) -> UIFont? {
        let suffix: String
        switch weight.cssWeight {
        case ..<450: suffix = "Regular"
        case ..<550: suffix = "Medium"
        case ..<650: suffix = prefix == "GeistMono" ? "Medium" : "SemiBold"
        default: suffix = "Bold"
        }
        return UIFont(name: "\(prefix)-\(suffix)", size: size)
    }

    /// Navigation bar titles are UIKit-drawn; push the active pairing into them.
    static func applyNavigationBarFonts(pairing: FontPairing) {
        let bar = UINavigationBar.appearance()
        if pairing == .system {
            bar.largeTitleTextAttributes = nil
            bar.titleTextAttributes = nil
            return
        }
        bar.largeTitleTextAttributes = [
            .font: uiFont(.largeTitle, weight: .bold, pairing: pairing),
            .kern: STBXTextRole.largeTitle.tracking
        ]
        bar.titleTextAttributes = [
            .font: uiFont(.headline, weight: .semibold, pairing: pairing)
        ]
    }
}

private enum AxisTag {
    static let wght: UInt32 = 0x7767_6874 // 'wght'
    static let opsz: UInt32 = 0x6F70_737A // 'opsz'
    static let wdth: UInt32 = 0x7764_7468 // 'wdth'
}

extension Font.Weight {
    var uiWeight: UIFont.Weight {
        switch self {
        case .ultraLight: return .ultraLight
        case .thin: return .thin
        case .light: return .light
        case .medium: return .medium
        case .semibold: return .semibold
        case .bold: return .bold
        case .heavy: return .heavy
        case .black: return .black
        default: return .regular
        }
    }
}

extension UIFont.Weight {
    /// CSS / OpenType `wght` axis value.
    var cssWeight: Double {
        switch self {
        case .ultraLight: return 200
        case .thin: return 250
        case .light: return 300
        case .medium: return 500
        case .semibold: return 600
        case .bold: return 700
        case .heavy: return 800
        case .black: return 900
        default: return 400
        }
    }
}

// MARK: - SwiftUI surface

extension EnvironmentValues {
    @Entry var stbxFontPairing: FontPairing = .bricolageHanken
}

private struct STBXFontModifier: ViewModifier {
    let role: STBXTextRole
    let weight: Font.Weight?
    @Environment(\.stbxFontPairing) private var pairing
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    func body(content: Content) -> some View {
        content
            .font(STBXTypography.font(role, weight: weight, pairing: pairing, dynamicTypeSize: dynamicTypeSize))
            .tracking(role.tracking)
    }
}

extension View {
    /// Sets text in the active STBX font pairing, scaled for Dynamic Type.
    func stbxFont(_ role: STBXTextRole, weight: Font.Weight? = nil) -> some View {
        modifier(STBXFontModifier(role: role, weight: weight))
    }
}

struct SectionTitle: View {
    let text: String
    var body: some View { Text(text).stbxFont(.footnote) }
}

extension Section where Parent == SectionTitle, Content: View, Footer == EmptyView {
    /// A titled section whose header is set in the active typeface; the plain title ignores it.
    init(styled title: String, @ViewBuilder content: () -> Content) {
        self.init(content: content) { SectionTitle(text: title) }
    }
}
