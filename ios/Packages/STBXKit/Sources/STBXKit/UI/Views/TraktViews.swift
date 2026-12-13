import SwiftUI

/// The Trakt row in Settings: connect, or see that it's connected.
struct TraktSection: View {
    @Bindable var appState: STBXAppState
    @State private var isConnecting = false

    var body: some View {
        Section {
            if appState.trakt == nil {
                Button("Connect Trakt", systemImage: "link") { isConnecting = true }
            } else {
                LabeledContent("Trakt", value: "Connected")
                Button("Disconnect", role: .destructive) {
                    Task { await appState.signOutOfTrakt() }
                }
            }
        } header: {
            Text("Trakt").stbxFont(.footnote)
        } footer: {
            Text("Keeps what you've watched, where you stopped and your watchlist in step across apps. The titles you play are sent to Trakt.").stbxFont(.footnote)
        }
        .sheet(isPresented: $isConnecting) {
            TraktSignInSheet(appState: appState)
                .presentationDetents([.medium])
        }
    }
}

private struct TraktSignInSheet: View {
    let appState: STBXAppState
    @Environment(\.dismiss) private var dismiss
    @Environment(\.openURL) private var openURL

    private enum Step {
        case requesting
        case waiting(TraktCode)
        case failed(String)
    }

    @State private var step = Step.requesting
    @State private var attempt = 0

    var body: some View {
        VStack(spacing: 20) {
            switch step {
            case .requesting:
                ProgressView("Getting a code…")
            case .waiting(let code):
                Text("Enter this code on Trakt")
                    .stbxFont(.headline)
                Text(code.user_code)
                    .stbxFont(.monoTitle, weight: .bold)
                    .textSelection(.enabled)
                Button {
                    UIPasteboard.general.string = code.user_code
                    if let url = URL(string: code.verification_url) { openURL(url) }
                } label: {
                    Label("Copy Code and Open Trakt", systemImage: "safari")
                        .frame(maxWidth: .infinity)
                }
                .stbxGlassButton(prominent: true)
                .controlSize(.large)
                ProgressView("Waiting for you to approve…")
                    .stbxFont(.footnote)
                    .foregroundStyle(.secondary)
            case .failed(let message):
                Text(message)
                    .multilineTextAlignment(.center)
                Button("Try Again") { attempt += 1 }
                    .stbxGlassButton(prominent: true)
            }
        }
        .padding(28)
        // Dismissing the sheet cancels the wait.
        .task(id: attempt) {
            step = .requesting
            do {
                let code = try await TraktService.shared.requestCode()
                step = .waiting(code)
                try await TraktService.shared.waitForApproval(code)
                await appState.refreshTrakt()
                dismiss()
            } catch is CancellationError {
                return
            } catch {
                step = .failed(error.localizedDescription)
            }
        }
    }
}

/// A watchlist entry: finds the title on the portal and opens its page.
struct TraktTitleView: View {
    @Bindable var appState: STBXAppState
    let listing: TraktListing

    private enum Lookup {
        case searching
        case found(UnifiedMediaItem)
        case missing
    }

    @State private var lookup = Lookup.searching

    var body: some View {
        Group {
            switch lookup {
            case .searching:
                ProgressView("Looking on your portal…")
            case .found(let media) where media.isSeries:
                SeriesDetailView(appState: appState, media: media)
            case .found(let media):
                MovieDetailView(appState: appState, media: media)
            case .missing:
                ContentUnavailableView(
                    "Not on This Portal", systemImage: "magnifyingglass",
                    description: Text("Your provider doesn't list \(listing.title.title).")
                )
            }
        }
        .task {
            let wantsSeries = if case .show = listing { true } else { false }
            let results = await appState.searchCatalog(query: listing.title.title)
                .filter { $0.isSeries == wantsSeries }
            let match = MediaNormalization.groupByCanonicalTitle(results).first {
                TraktTitle(title: $0.canonicalTitle).key == listing.title.key
            }
            lookup = match.map(Lookup.found) ?? .missing
        }
    }
}
