import StoreKit
import SwiftData
import SwiftUI

struct STBXRootView: View {
    @Environment(\.modelContext) private var modelContext
    @Environment(\.horizontalSizeClass) private var sizeClass
    @State private var appState = STBXAppState()
    @State private var isSplashFinished = false
    @Environment(\.scenePhase) private var scenePhase

    init() {}

    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    private var pairing: FontPairing { appState.themeStore.fontPairing }

    var body: some View {
        ZStack {
            // First run shows setup in place of the tabs, so the splash dissolves straight into
            // it and setup dissolves into Home. (A full-screen cover would sit above the splash.)
            if appState.showOnboarding && !appState.themeStore.hasOnboarded {
                OnboardingFlowView(appState: appState, isFirstRun: true)
                    .transition(.opacity)
            } else {
                rootTabShell
                    // New bars pick up title fonts; every view re-reads `Theme.accent`.
                    .id("\(pairing.rawValue)\(appState.themeStore.accentHex)")
                    .transition(.opacity)
            }
            if !isSplashFinished {
                SplashView(accent: appState.themeStore.accentColor) {
                    isSplashFinished = true
                }
                .zIndex(1)
            }
        }
        .animation(.smooth(duration: 0.5), value: appState.themeStore.hasOnboarded)
            .sheet(isPresented: addPortalBinding) {
                OnboardingFlowView(appState: appState, isFirstRun: false)
            }
            .preferredColorScheme(appState.themeStore.canvasTone.preferredColorScheme)
            .environment(\.stbxFontPairing, pairing)
            .environment(\.font, STBXTypography.font(.body, pairing: pairing, dynamicTypeSize: dynamicTypeSize))
            .fullScreenCover(isPresented: $appState.playback.isFullScreenPresented) {
                CinemaPlayerView(appState: appState)
            }
            .sheet(isPresented: $appState.showSettings) {
                SettingsView(appState: appState)
            }
            .sheet(isPresented: Binding(
                get: { appState.sessionConflictMessage != nil },
                set: { if !$0 { appState.sessionConflictMessage = nil } }
            )) {
                SessionConflictSheet(appState: appState)
            }
            .alert("Notice", isPresented: Binding(
                get: { appState.statusBannerError != nil },
                set: { if !$0 { appState.statusBannerError = nil } }
            )) {
                Button("OK", role: .cancel) { appState.statusBannerError = nil }
            } message: {
                Text(appState.statusBannerError ?? "")
            }
            // Outside the sheets and covers above, so they take the theme colour too.
            .tint(appState.themeStore.accentColor)
            .onChange(of: scenePhase) { _, phase in
                if phase == .active { appState.playback.cast.reconnectIfNeeded() }
            }
            // Finishes tips approved later (Ask to Buy, an interrupted purchase).
            .task {
                for await update in Transaction.updates {
                    if case .verified(let transaction) = update { await transaction.finish() }
                }
            }
            .task {
                await appState.bootstrapIfNeeded(context: modelContext)
            }
    }

    /// A white magnifier; the colour comes from the tinted glass behind it (`SearchGlassTint`).
    private static let searchGlyph: UIImage = {
        let config = UIImage.SymbolConfiguration(pointSize: 21, weight: .semibold)
        return (UIImage(systemName: "magnifyingglass", withConfiguration: config) ?? UIImage())
            .withTintColor(.white, renderingMode: .alwaysOriginal)
    }()

    private var addPortalBinding: Binding<Bool> {
        Binding(
            get: { appState.showOnboarding && appState.themeStore.hasOnboarded },
            set: { if !$0 { appState.showOnboarding = false } }
        )
    }

    /// iOS 26.1+: Apple's bottom accessory, enabled only while something plays, so it shrinks
    /// into the tab bar on scroll. Earlier: `MiniPlayerInset`. The branch is fixed per OS
    /// version, so it never rebuilds the tab view at runtime.
    @ViewBuilder
    private var rootTabShell: some View {
        if #available(iOS 26.1, *) {
            tabs.tabViewBottomAccessory(isEnabled: appState.playback.hasActiveSession) {
                NativeMiniPlayer(appState: appState)
            }
        } else {
            tabs
        }
    }

    private var tabs: some View {
        TabView(selection: $appState.selectedTab) {
            Tab("Home", systemImage: "play.tv", value: STBXTab.home) {
                NavigationStack {
                    HomeTheatreView(appState: appState)
                }
                .modifier(MiniPlayerInset(appState: appState))
            }

            Tab("Live TV", systemImage: "dot.radiowaves.left.and.right", value: STBXTab.live) {
                NavigationStack {
                    LiveTVView(appState: appState)
                }
                .modifier(MiniPlayerInset(appState: appState))
            }

            Tab("Movies & Series", systemImage: "film.stack", value: STBXTab.library) {
                NavigationStack {
                    VODLibraryView(appState: appState)
                }
                .modifier(MiniPlayerInset(appState: appState))
            }

            Tab("Saved", systemImage: "bookmark.fill", value: STBXTab.saved) {
                NavigationStack {
                    SavedCollectionsView(appState: appState)
                }
                .modifier(MiniPlayerInset(appState: appState))
            }

            // The system's search tab: detached button that morphs into the search field.
            Tab(value: STBXTab.search, role: .search) {
                NavigationStack {
                    UniversalSearchView(appState: appState)
                }
                .modifier(MiniPlayerInset(appState: appState))
            } label: {
                Label {
                    Text("Search")
                } icon: {
                    Image(uiImage: Self.searchGlyph)
                }
            }

            // The sidebar is an iPad thing: a large iPhone turned sideways is also "regular" width,
            // and would put these in its tab bar.
            if UIDevice.current.userInterfaceIdiom == .pad && sizeClass == .regular {
                TabSection("Live Categories") {
                    ForEach(appState.liveGenres) { genre in
                        Tab(genre.title, systemImage: "folder", value: STBXTab.genre(genre.id)) {
                            NavigationStack {
                                LiveTVView(appState: appState, initialGenreId: genre.id)
                            }
                            .modifier(MiniPlayerInset(appState: appState))
                        }
                        .tabPlacement(.sidebarOnly)
                    }
                }
                // The section too, or it takes a place in the top bar and pushes Saved off it.
                .tabPlacement(.sidebarOnly)
            }
        }
        .tabViewStyle(.sidebarAdaptable)
        .background {
            if #available(iOS 26.0, *), UIDevice.current.userInterfaceIdiom == .phone {
                // Re-applied when the theme or tab changes, and when Settings closes.
                SearchGlassTint(color: UIColor(appState.themeStore.accentColor.mix(with: .white, by: 0.2)), trigger: .init(tab: appState.selectedTab, settingsShown: appState.showSettings))
            }
        }
        .stbxTabBarMinimizeOnScroll()
        .stbxSearchActivatesOnSelect()
    }
}

/// Below iOS 26.1 (no switchable accessory): a glass mini player above the tab bar, present only
/// while something is playing. On 26.1+ the native accessory replaces it.
private struct MiniPlayerInset: ViewModifier {
    let appState: STBXAppState

    func body(content: Content) -> some View {
        if #available(iOS 26.1, *) {
            content
        } else {
            inset(content)
        }
    }

    private func inset(_ content: Content) -> some View {
        content.safeAreaInset(edge: .bottom, spacing: 0) {
            if appState.playback.hasActiveSession {
                MiniPlayerAccessoryView(appState: appState)
                    .stbxGlassSurface(in: Capsule(), interactive: true)
                    .padding(.horizontal, 16)
                    .padding(.bottom, 8)
                    .transition(.move(edge: .bottom).combined(with: .opacity))
            }
        }
        .animation(.smooth(duration: 0.35), value: appState.playback.hasActiveSession)
    }
}

/// The accessory reports whether it sits above the tab bar or tucked inline beside the
/// shrunken bar; inline it drops to title and play/pause.
@available(iOS 26.1, *)
private struct NativeMiniPlayer: View {
    let appState: STBXAppState
    @Environment(\.tabViewBottomAccessoryPlacement) private var placement

    var body: some View {
        MiniPlayerAccessoryView(appState: appState, compact: placement == .inline)
    }
}

/// The app's single entry point into the package.
public struct STBXMain: View {
    public init() {}

    public var body: some View {
        STBXRootView()
            .modelContainer(for: [PortalProfile.self, FavoriteItem.self, HistoryItem.self, WatchProgress.self, EpisodeMark.self])
    }
}
