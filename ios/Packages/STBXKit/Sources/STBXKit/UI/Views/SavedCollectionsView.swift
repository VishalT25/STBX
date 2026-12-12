import SwiftUI

struct SavedCollectionsView: View {
    @Bindable var appState: STBXAppState

    var body: some View {
        List {
            if !appState.watchProgress.isEmpty {
                Section(styled: "Continue Watching") {
                    ForEach(appState.watchProgress) { prog in
                        HStack {
                            VStack(alignment: .leading, spacing: 2) {
                                Text(prog.title)
                                    .stbxFont(.body, weight: .medium)
                                Text("\(Int(prog.percentage.rounded()))% complete")
                                    .stbxFont(.caption)
                                    .monospacedDigit()
                                    .foregroundStyle(.secondary)
                            }
                            Spacer()
                            Button {
                                Task { await appState.resume(prog) }
                            } label: {
                                // Not a Label: in a list its icon takes the tint and vanishes into the button.
                                HStack(spacing: 6) {
                                    Image(systemName: "play.fill")
                                    Text("Resume")
                                }
                                    .stbxFont(.subheadline, weight: .semibold)
                                    .padding(.horizontal, 6)
                            }
                            .stbxGlassButton(prominent: true)
                            .accessibilityLabel("Resume \(prog.title)")
                        }
                        .swipeActions(edge: .trailing) {
                            Button("Remove", systemImage: "trash", role: .destructive) { appState.remove(prog) }
                        }
                    }
                }
            }

            Section(styled: "Bookmarks") {
                if appState.favorites.isEmpty {
                    Text("Bookmark a channel, film or series and it shows up here.")
                        .foregroundStyle(.secondary)
                } else {
                    ForEach(appState.favorites) { fav in
                        if let payload = fav.channelPayloadJSON,
                           let channel = try? JSONDecoder().decode(StalkerChannel.self, from: payload) {
                            SavedRow(appState: appState, channel: channel, type: MediaType(rawValue: fav.mediaTypeRaw) ?? .live) {
                                Label(fav.title, systemImage: fav.mediaTypeRaw == MediaType.live.rawValue ? "tv" : "film")
                                    .foregroundStyle(.primary)
                            }
                        }
                    }
                }
            }

            if let watchlist = appState.trakt?.watchlist, !watchlist.isEmpty {
                Section(styled: "Trakt Watchlist") {
                    ForEach(watchlist.prefix(30), id: \.self) { listing in
                        NavigationLink {
                            TraktTitleView(appState: appState, listing: listing)
                        } label: {
                            Label(listing.title.title, systemImage: "bookmark")
                                .foregroundStyle(.primary)
                        }
                    }
                }
            }

            if !appState.history.isEmpty {
                Section(styled: "Recently Watched") {
                    ForEach(appState.history.prefix(20)) { hist in
                        if let ch = try? JSONDecoder().decode(StalkerChannel.self, from: hist.channelPayloadJSON) {
                            SavedRow(appState: appState, channel: ch, type: MediaType(rawValue: hist.mediaTypeRaw) ?? .live) {
                                HStack {
                                    Text(ChannelBrandingParser.parse(ch).cleanName)
                                        .foregroundStyle(.primary)
                                    Spacer()
                                    Text(hist.watchedAt, style: .relative)
                                        .stbxFont(.caption)
                                        .foregroundStyle(.secondary)
                                }
                            }
                            .swipeActions(edge: .trailing) {
                                Button("Remove", systemImage: "trash", role: .destructive) { appState.remove(hist) }
                            }
                        }
                    }
                    Button("Clear History", role: .destructive) { appState.clearHistory() }
                }
            }
        }
        .listStyle(.insetGrouped)
        .scrollContentBackground(.hidden)
        .background(appState.themeStore.canvasTone.backgroundColor)
        .navigationTitle("Saved")
        .navigationBarTitleDisplayMode(.large)
        .toolbar {
            STBXBrandToolbarItem()
            ToolbarItem(placement: .topBarTrailing) {
                PortalProfileToolbarMenu(appState: appState)
            }
        }
    }
}

/// A saved title: channels and films play; a series opens its page, since the show itself
/// has no video.
private struct SavedRow<Label: View>: View {
    let appState: STBXAppState
    let channel: StalkerChannel
    let type: MediaType
    @ViewBuilder var label: () -> Label

    var body: some View {
        if type == .series, let media = MediaNormalization.groupByCanonicalTitle([channel]).first {
            NavigationLink {
                SeriesDetailView(appState: appState, media: media)
            } label: { label() }
        } else {
            Button {
                Task { await appState.playChannel(channel, mediaType: type) }
            } label: { label() }
        }
    }
}

struct UniversalSearchView: View {
    @Bindable var appState: STBXAppState
    @State private var query: String = ""
    @State private var results: [StalkerChannel] = []
    @State private var isSearching: Bool = false

    private var liveResults: [StalkerChannel] {
        results.filter { !MediaNormalization.isVodChannel($0) }
    }

    private var movieResults: [UnifiedMediaItem] {
        MediaNormalization.groupByCanonicalTitle(results.filter { MediaNormalization.isVodChannel($0) && !$0.isSeries })
    }

    private var seriesResults: [UnifiedMediaItem] {
        MediaNormalization.groupByCanonicalTitle(results.filter { $0.isSeries })
    }

    var body: some View {
        Group {
            if query.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
                ContentUnavailableView(
                    "Search STBX",
                    systemImage: "magnifyingglass",
                    description: Text("Find live channels, sports fixtures, movies, and series.")
                )
            } else if isSearching && results.isEmpty {
                ProgressView("Searching Catalog…")
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else if results.isEmpty {
                ContentUnavailableView.search(text: query)
            } else {
                List {
                    if isSearching {
                        Section {
                            HStack(spacing: 10) {
                                ProgressView()
                                Text("Searching portal catalog…")
                                    .stbxFont(.subheadline)
                                    .foregroundStyle(.secondary)
                            }
                        }
                    }
                    if !liveResults.isEmpty {
                        Section(styled: "Live Channels") {
                            ForEach(liveResults) { ch in
                                Button {
                                    Task { await appState.playChannel(ch, mediaType: .live) }
                                } label: {
                                    HStack {
                                        Text(ChannelBrandingParser.parse(ch).cleanName)
                                        Spacer()
                                        if let num = ch.number {
                                            Text("CH \(num)")
                                                .stbxFont(.caption)
                                                .monospacedDigit()
                                                .foregroundStyle(.secondary)
                                        }
                                    }
                                }
                                .contextMenu {
                                    Button("Watch Now", systemImage: "play.fill") {
                                        Task { await appState.playChannel(ch, mediaType: .live) }
                                    }
                                    Button(
                                        appState.isFavorite(ch.id) ? "Remove Bookmark" : "Bookmark",
                                        systemImage: appState.isFavorite(ch.id) ? "bookmark.slash" : "bookmark"
                                    ) { appState.toggleFavorite(ch, mediaType: .live) }
                                } preview: {
                                    ChannelPreview(
                                        title: ChannelBrandingParser.parse(ch).cleanName,
                                        logo: ch.logo,
                                        resolve: { await appState.previewSource(for: ch) }
                                    )
                                }
                            }
                        }
                    }

                    if !movieResults.isEmpty {
                        Section(styled: "Movies") {
                            ForEach(movieResults) { item in
                                NavigationLink {
                                    MovieDetailView(appState: appState, media: item)
                                } label: {
                                    VStack(alignment: .leading, spacing: 2) {
                                        Text(item.canonicalTitle)
                                        if item.editions.count > 1 {
                                            Text("\(item.editions.count) Audio Editions")
                                                .stbxFont(.caption)
                                                .foregroundStyle(.secondary)
                                        }
                                    }
                                }
                            }
                        }
                    }

                    if !seriesResults.isEmpty {
                        Section(styled: "Series") {
                            ForEach(seriesResults) { item in
                                NavigationLink {
                                    SeriesDetailView(appState: appState, media: item)
                                } label: {
                                    Text(item.canonicalTitle)
                                }
                            }
                        }
                    }
                }
                .listStyle(.insetGrouped)
                .scrollContentBackground(.hidden)
            }
        }
        .background(appState.themeStore.canvasTone.backgroundColor)
        .navigationTitle("Search")
        .navigationBarTitleDisplayMode(.large)
        .searchable(text: $query, prompt: "Channels, series, and movies")
        .task(id: query) {
            let trimmed = query.trimmingCharacters(in: .whitespacesAndNewlines)
            guard !trimmed.isEmpty else {
                results = []
                isSearching = false
                return
            }
            // "Nothing found" is only true once the search has finished.
            isSearching = true
            // Instant 0ms local matches first
            let localPool = appState.liveChannels + appState.vodItems + appState.seriesItems
            results = localPool.filter {
                $0.name.localizedCaseInsensitiveContains(trimmed) || ($0.number?.contains(trimmed) ?? false)
            }
            try? await Task.sleep(for: .milliseconds(180))
            if Task.isCancelled { return }
            let remote = await appState.searchCatalog(query: trimmed)
            if !Task.isCancelled {
                var seen = Set<String>()
                results = (remote + results).filter { seen.insert($0.id).inserted }
                isSearching = false
            }
        }
    }
}
