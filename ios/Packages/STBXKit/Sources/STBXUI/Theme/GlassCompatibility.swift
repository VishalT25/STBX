import Observation
import STBXCore
import STBXPlayer
import SwiftUI

public enum AccentPreset: String, CaseIterable, Identifiable, Sendable {
    case bordeaux = "#E11D48"
    case cobalt = "#2563EB"
    case emerald = "#059669"
    case amber = "#D97706"
    case violet = "#7C3AED"
    case cyan = "#06B6D4"
    case coral = "#F97316"

    public var id: String { rawValue }

    public var label: String {
        switch self {
        case .bordeaux: return "Bordeaux"
        case .cobalt: return "Cobalt"
        case .emerald: return "Emerald"
        case .amber: return "Amber"
        case .violet: return "Violet"
        case .cyan: return "Cyan"
        case .coral: return "Coral"
        }
    }

    public var color: Color {
        switch self {
        case .bordeaux: return Color(red: 0.882, green: 0.114, blue: 0.282)
        case .cobalt: return Color(red: 0.145, green: 0.388, blue: 0.922)
        case .emerald: return Color(red: 0.020, green: 0.588, blue: 0.412)
        case .amber: return Color(red: 0.851, green: 0.467, blue: 0.024)
        case .violet: return Color(red: 0.486, green: 0.227, blue: 0.929)
        case .cyan: return Color(red: 0.024, green: 0.714, blue: 0.831)
        case .coral: return Color(red: 0.976, green: 0.451, blue: 0.086)
        }
    }
}

public enum CanvasTone: String, CaseIterable, Identifiable, Sendable {
    case obsidian
    case oled
    case charcoal
    case system

    public var id: String { rawValue }

    public var label: String {
        switch self {
        case .obsidian: return "Obsidian"
        case .oled: return "Pure Black"
        case .charcoal: return "Charcoal"
        case .system: return "Match System"
        }
    }

    public var preferredColorScheme: ColorScheme? {
        switch self {
        case .system: return nil
        case .obsidian, .oled, .charcoal: return .dark
        }
    }

    public var backgroundColor: Color {
        switch self {
        case .obsidian: return Color(red: 0.051, green: 0.047, blue: 0.055)
        case .oled: return .black
        case .charcoal: return Color(red: 0.078, green: 0.071, blue: 0.082)
        case .system: return Color(uiColor: .systemBackground)
        }
    }

}

@MainActor
@Observable
public final class STBXThemeStore {
    public var accentHex: String {
        didSet {
            UserDefaults.standard.set(accentHex, forKey: "stbx_theme_color")
            Theme.accent = accentColor
        }
    }
    public var canvasToneRaw: String {
        didSet { UserDefaults.standard.set(canvasToneRaw, forKey: "stbx_theme_bg") }
    }
    public var fontPairingRaw: String {
        didSet {
            UserDefaults.standard.set(fontPairingRaw, forKey: "stbx_font_pairing")
            STBXTypography.applyNavigationBarFonts(pairing: fontPairing)
        }
    }
    public var bufferModeRaw: String {
        didSet { UserDefaults.standard.set(bufferModeRaw, forKey: "stbx_buffer_mode") }
    }
    public var controlsTimeoutSeconds: Double {
        didSet { UserDefaults.standard.set(controlsTimeoutSeconds, forKey: "stbx_controls_timeout") }
    }
    public var autoRefreshExpiredSession: Bool {
        didSet { UserDefaults.standard.set(autoRefreshExpiredSession, forKey: "stbx_auto_refresh_session") }
    }
    public var hasOnboarded: Bool {
        didSet { UserDefaults.standard.set(hasOnboarded, forKey: "stbx_onboarded") }
    }

    public init() {
        STBXTypography.registerBundledFonts()
        let d = UserDefaults.standard
        self.accentHex = d.string(forKey: "stbx_theme_color") ?? AccentPreset.bordeaux.rawValue
        self.canvasToneRaw = d.string(forKey: "stbx_theme_bg") ?? CanvasTone.obsidian.rawValue
        self.fontPairingRaw = d.string(forKey: "stbx_font_pairing") ?? FontPairing.bricolageHanken.rawValue
        self.bufferModeRaw = d.string(forKey: "stbx_buffer_mode") ?? BufferMode.balanced.rawValue
        let timeout = d.double(forKey: "stbx_controls_timeout")
        self.controlsTimeoutSeconds = timeout > 0 ? timeout : 3.5
        self.autoRefreshExpiredSession = d.object(forKey: "stbx_auto_refresh_session") as? Bool ?? true
        self.hasOnboarded = d.bool(forKey: "stbx_onboarded")
        STBXTypography.applyNavigationBarFonts(pairing: fontPairing)
        Theme.accent = accentColor
    }

    public var accentPreset: AccentPreset {
        AccentPreset(rawValue: accentHex) ?? .bordeaux
    }

    public var accentColor: Color {
        accentPreset.color
    }

    public var canvasTone: CanvasTone {
        CanvasTone(rawValue: canvasToneRaw) ?? .obsidian
    }

    public var fontPairing: FontPairing {
        FontPairing(rawValue: fontPairingRaw) ?? .bricolageHanken
    }


    public var bufferMode: BufferMode {
        BufferMode(rawValue: bufferModeRaw) ?? .balanced
    }
}

// MARK: - Dual-Tier Liquid Glass (iOS 26+) & Native Material (iOS 18–25) Modifiers

public struct STBXGlassContainer<Content: View>: View {
    private let spacing: CGFloat
    private let content: () -> Content

    public init(spacing: CGFloat = 10, @ViewBuilder content: @escaping () -> Content) {
        self.spacing = spacing
        self.content = content
    }

    public var body: some View {
        if #available(iOS 26.0, *) {
            GlassEffectContainer(spacing: spacing) {
                HStack(spacing: spacing) {
                    content()
                }
            }
        } else {
            HStack(spacing: spacing) {
                content()
            }
        }
    }
}

public extension View {
    @ViewBuilder
    func stbxGlassSurface<S: Shape>(in shape: S, interactive: Bool = false) -> some View {
        if #available(iOS 26.0, *) {
            self.glassEffect(.regular.interactive(interactive), in: shape)
        } else {
            self
                .background(.ultraThinMaterial, in: shape)
                .overlay(shape.stroke(Color.white.opacity(0.12), lineWidth: 0.5))
        }
    }

    @ViewBuilder
    func stbxClearGlassSurface<S: Shape>(in shape: S, interactive: Bool = true) -> some View {
        if #available(iOS 26.0, *) {
            self.glassEffect(.clear.interactive(interactive), in: shape)
        } else {
            self
                .background(.ultraThinMaterial, in: shape)
                .overlay(shape.stroke(Color.white.opacity(0.14), lineWidth: 0.5))
        }
    }

    @ViewBuilder
    func stbxGlassButton(prominent: Bool = false) -> some View {
        if #available(iOS 26.0, *) {
            if prominent {
                self.buttonStyle(.glassProminent)
            } else {
                // Matches system glass controls: label color, not tint, on the regular variant.
                self.foregroundStyle(.primary).buttonStyle(.glass)
            }
        } else {
            if prominent {
                self
                    .buttonStyle(.borderedProminent)
                    .buttonBorderShape(.capsule)
            } else {
                self
                    .buttonStyle(.bordered)
                    .buttonBorderShape(.capsule)
            }
        }
    }

    @ViewBuilder
    func stbxSearchActivatesOnSelect() -> some View {
        if #available(iOS 26.0, *) {
            self.tabViewSearchActivation(.searchTabSelection)
        } else {
            self
        }
    }

    @ViewBuilder
    func stbxTabBarMinimizeOnScroll() -> some View {
        if #available(iOS 26.0, *) {
            self.tabBarMinimizeBehavior(.onScrollDown)
        } else {
            self
        }
    }


    @ViewBuilder
    func stbxSoftTopScrollEdge() -> some View {
        if #available(iOS 26.0, *) {
            self.scrollEdgeEffectStyle(.soft, for: .top)
        } else {
            self
        }
    }

}
