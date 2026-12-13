import SwiftUI

enum LiveLayout: String, CaseIterable {
    case grid, list, guide

    var label: String {
        switch self {
        case .grid: "Grid"
        case .list: "List"
        case .guide: "Guide"
        }
    }

    var symbol: String {
        switch self {
        case .grid: "square.grid.2x2"
        case .list: "list.bullet"
        case .guide: "calendar.day.timeline.left"
        }
    }
}

struct LiveTVView: View {
    @Bindable var appState: STBXAppState
    @Environment(\.horizontalSizeClass) private var sizeClass

    @AppStorage("stbx_live_layout") private var layout = LiveLayout.grid
    @State private var showEPG: Bool = false
    @State private var epgChannel: StalkerChannel?
    @State private var epgPrograms: [StalkerEPGProgram]?
    @State private var showCategories = false
    @AppStorage("stbx_live_recent_genres") private var recentGenresRaw = ""

    init(appState: STBXAppState, initialGenreId: String? = nil) {
        self.appState = appState
        if let initialGenreId {
            appState.selectedGenreId = initialGenreId
        }
    }

    private var gridColumns: [GridItem] {
        let minWidth: CGFloat = sizeClass == .regular ? 240 : 165
        return [GridItem(.adaptive(minimum: minWidth, maximum: 320), spacing: 14)]
    }

    var body: some View {
        VStack(spacing: 0) {
            if sizeClass == .compact && !appState.liveGenres.isEmpty {
                genreChipBar
            }

            if appState.isLoadingLive && appState.liveChannels.isEmpty {
                ProgressView("Loading Channels…")
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else {
                switch layout {
                case .grid: grid
                case .list: list
                case .guide: GuideView(appState: appState)
                }
            }
        }
        .background(appState.themeStore.canvasTone.backgroundColor)
        .navigationTitle("Live TV")
        .navigationBarTitleDisplayMode(.large)
        .toolbar {
            STBXBrandToolbarItem()
            ToolbarItemGroup(placement: .topBarTrailing) {
                if appState.playback.previousChannel != nil {
                    Button {
                        Task { await appState.recallLastChannel() }
                    } label: {
                        Image(systemName: "arrow.uturn.backward")
                    }
                    .accessibilityLabel("Recall Previous Channel")
                }

                Menu {
                    Picker("Layout", selection: $layout) {
                        ForEach(LiveLayout.allCases, id: \.self) { Label($0.label, systemImage: $0.symbol) }
                    }
                } label: {
                    Image(systemName: layout.symbol)
                }
                .accessibilityLabel("Layout: \(layout.label)")

                PortalProfileToolbarMenu(appState: appState)
            }
        }
        .sheet(isPresented: $showCategories) {
            CategoryPickerSheet(
                genres: appState.liveGenres,
                selectedId: appState.selectedGenreId,
                recentIds: recentGenreIds
            ) { genre in
                select(genre)
            }
            .presentationDetents([.medium, .large])
        }
        .sheet(isPresented: Binding(
            get: { showEPG && sizeClass == .compact },
            set: { showEPG = $0 }
        )) {
            if let epgChannel {
                EPGGuideView(channel: epgChannel, programs: epgPrograms)
                    .presentationDetents([.medium, .large])
            }
        }
        .inspector(isPresented: Binding(
            get: { showEPG && sizeClass == .regular },
            set: { showEPG = $0 }
        )) {
            if let epgChannel {
                EPGGuideView(channel: epgChannel, programs: epgPrograms)
                    .inspectorColumnWidth(min: 300, ideal: 340, max: 400)
            }
        }
    }

    private var grid: some View {
        ScrollView {
            Text("Touch and hold a channel to preview it.")
                .stbxFont(.footnote)
                .foregroundStyle(.secondary)
                .frame(maxWidth: .infinity, alignment: .leading)
                .padding(.horizontal, 16)
                .padding(.top, 8)
            LazyVGrid(columns: gridColumns, spacing: 16) {
                ForEach(appState.liveChannels) { channel in
                    ChannelCardView(
                        channel: channel,
                        isActive: appState.playback.currentChannel?.id == channel.id,
                        isFavorite: appState.isFavorite(channel.id),
                        onTap: {
                            Task { await appState.playChannel(channel, mediaType: .live) }
                        },
                        onToggleFavorite: {
                            appState.toggleFavorite(channel, mediaType: .live)
                        },
                        onShowEPG: {
                            openEPG(for: channel)
                        },
                        preview: { await appState.previewSource(for: channel) }
                    )
                }
            }
            .padding(16)
        }
    }

    private var list: some View {
        List(appState.liveChannels) { channel in
            let info = ChannelBrandingParser.parse(channel)
            Button {
                Task { await appState.playChannel(channel, mediaType: .live) }
            } label: {
                HStack(spacing: 12) {
                    if let num = channel.number {
                        Text(num)
                            .stbxFont(.caption, weight: .semibold)
                            .monospacedDigit()
                            .foregroundStyle(.secondary)
                            .frame(width: 36, alignment: .trailing)
                    }
                    ZStack {
                        Theme.placeholder
                        Image(systemName: info.sportSymbol)
                            .font(.caption.weight(.semibold))
                            .foregroundStyle(.white)
                    }
                    .frame(width: 48, height: 32)
                    .clipShape(RoundedRectangle(cornerRadius: 8, style: .continuous))

                    VStack(alignment: .leading, spacing: 2) {
                        Text(info.cleanName)
                            .stbxFont(.body, weight: .medium)
                            .foregroundStyle(.primary)
                        Text(info.displayInfo)
                            .stbxFont(.caption)
                            .foregroundStyle(.secondary)
                    }
                    Spacer()
                    if appState.playback.currentChannel?.id == channel.id {
                        Image(systemName: "speaker.wave.2.fill")
                            .foregroundStyle(Theme.accent)
                            .accessibilityLabel("Playing")
                    }
                }
            }
            .swipeActions(edge: .leading) {
                Button("EPG", systemImage: "calendar") {
                    openEPG(for: channel)
                }
                .tint(.blue)
            }
            .swipeActions(edge: .trailing) {
                Button(
                    appState.isFavorite(channel.id) ? "Unbookmark" : "Bookmark",
                    systemImage: appState.isFavorite(channel.id) ? "bookmark.slash" : "bookmark"
                ) {
                    appState.toggleFavorite(channel, mediaType: .live)
                }
                .tint(Theme.accent)
            }
        }
        .listStyle(.plain)
    }

    /// Past a handful of categories a row of chips stops being navigable, so the bar leads with a
    /// button that opens the whole list (searchable, recents on top).
    private var genreChipBar: some View {
        HStack(spacing: 2) {
            if appState.liveGenres.count > 5 {
                Button { showCategories = true } label: {
                    Image(systemName: "square.grid.2x2")
                        .font(.system(size: 15, weight: .semibold))
                        .frame(width: 22, height: 22)
                        .padding(.horizontal, 10)
                        .padding(.vertical, 7)
                }
                .stbxGlassButton()
                .accessibilityLabel("All categories")
                .accessibilityValue(currentGenreTitle)
                .accessibilityHint("Opens a searchable list of every category")
                .padding(.leading, 16)
            }
            ScrollViewReader { proxy in
                ScrollView(.horizontal, showsIndicators: false) {
                    HStack(spacing: 8) {
                        ForEach(appState.liveGenres) { genre in
                            let selected = appState.selectedGenreId == genre.id
                            Button {
                                select(genre)
                            } label: {
                                Text(genre.title)
                                    .stbxFont(.subheadline, weight: selected ? .semibold : .regular)
                                    .padding(.horizontal, 14)
                                    .padding(.vertical, 7)
                            }
                            .stbxGlassButton(prominent: selected)
                            .id(genre.id)
                        }
                    }
                    // Clear of the faded edges at rest.
                    .padding(.leading, appState.liveGenres.count > 5 ? Self.chipFade : 16)
                    .padding(.trailing, 16)
                    .padding(.vertical, 8)
                }
                // Chips dissolve at the edges instead of being sliced off beside the button.
                .mask {
                    HStack(spacing: 0) {
                        LinearGradient(colors: [.clear, .black], startPoint: .leading, endPoint: .trailing)
                            .frame(width: Self.chipFade)
                        Rectangle()
                        LinearGradient(colors: [.black, .clear], startPoint: .leading, endPoint: .trailing)
                            .frame(width: Self.chipFade)
                    }
                }
                // Otherwise the navigation bar takes this sideways scroll for the page's own.
                .modifier(NoScrollEdgeEffect())
                // Picking from the list can land far down the bar; bring the chip into view.
                .onChange(of: appState.selectedGenreId) { _, id in
                    withAnimation(.smooth) { proxy.scrollTo(id, anchor: .center) }
                }
                .onAppear { proxy.scrollTo(appState.selectedGenreId, anchor: .center) }
            }
        }
    }

    private static let chipFade: CGFloat = 18

    private var currentGenreTitle: String {
        appState.liveGenres.first { $0.id == appState.selectedGenreId }?.title ?? "All Channels"
    }

    private var recentGenreIds: [String] {
        recentGenresRaw.split(separator: ",").map(String.init)
    }

    private func select(_ genre: StalkerGenre) {
        if genre.id != "all" {
            var recents = recentGenreIds.filter { $0 != genre.id }
            recents.insert(genre.id, at: 0)
            recentGenresRaw = recents.prefix(4).joined(separator: ",")
        }
        Task { await appState.loadLiveCatalog(genreId: genre.id) }
    }

    private func openEPG(for channel: StalkerChannel) {
        epgChannel = channel
        epgPrograms = nil
        showEPG = true
        Task {
            epgPrograms = await appState.fetchEPG(for: channel.id)
        }
    }
}

struct EPGGuideView: View {
    let channel: StalkerChannel
    /// Nil while the schedule is still being fetched.
    let programs: [StalkerEPGProgram]?
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            List(programs ?? []) { prog in
                VStack(alignment: .leading, spacing: 6) {
                    HStack {
                        Text(prog.isLiveNow ? "On now · \(prog.timeRange)" : prog.timeRange)
                            .stbxFont(.caption, weight: prog.isLiveNow ? .semibold : .medium)
                            .monospacedDigit()
                            .foregroundStyle(prog.isLiveNow ? Theme.accent : .secondary)
                        Spacer()
                        if prog.isLiveNow {
                            Text("\(prog.remainingMinutes)m left")
                                .stbxFont(.caption2)
                                .monospacedDigit()
                                .foregroundStyle(.secondary)
                        }
                    }
                    Text(prog.name)
                        .stbxFont(.headline)
                    if let descr = prog.descr, !descr.isEmpty {
                        Text(descr)
                            .stbxFont(.subheadline)
                            .foregroundStyle(.secondary)
                    }
                    if prog.isLiveNow {
                        ProgressView(value: prog.progress)
                            .tint(Theme.accent)
                    }
                }
                .padding(.vertical, 4)
            }
            .overlay {
                if programs == nil {
                    ProgressView("Loading guide…")
                } else if programs?.isEmpty == true {
                    ContentUnavailableView(
                        "No Guide",
                        systemImage: "calendar",
                        description: Text("Your provider doesn't list programmes for this channel.")
                    )
                }
            }
            .navigationTitle(ChannelBrandingParser.parse(channel).cleanName)
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("Done") { dismiss() }
                }
            }
        }
    }
}

private struct NoScrollEdgeEffect: ViewModifier {
    func body(content: Content) -> some View {
        if #available(iOS 26.0, *) {
            content.scrollEdgeEffectHidden(true, for: .all)
        } else {
            content
        }
    }
}

/// Every category in one searchable list, with the ones used lately on top.
private struct CategoryPickerSheet: View {
    let genres: [StalkerGenre]
    let selectedId: String
    let recentIds: [String]
    let onSelect: (StalkerGenre) -> Void

    @Environment(\.dismiss) private var dismiss
    @State private var query = ""

    private var matches: [StalkerGenre] {
        let q = query.trimmingCharacters(in: .whitespaces)
        guard !q.isEmpty else { return genres }
        return genres.filter { $0.title.localizedCaseInsensitiveContains(q) }
    }

    private var recents: [StalkerGenre] {
        guard query.isEmpty else { return [] }
        return recentIds.compactMap { id in genres.first { $0.id == id } }
    }

    var body: some View {
        NavigationStack {
            List {
                if !recents.isEmpty {
                    Section("Recent") { ForEach(recents) { row($0) } }
                }
                Section(query.isEmpty ? "All Categories" : "Results") {
                    ForEach(matches) { row($0) }
                }
                if matches.isEmpty {
                    ContentUnavailableView.search(text: query)
                }
            }
            .navigationTitle("Categories")
            .navigationBarTitleDisplayMode(.inline)
            .searchable(text: $query, placement: .navigationBarDrawer(displayMode: .always), prompt: "Search categories")
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } }
            }
        }
    }

    private func row(_ genre: StalkerGenre) -> some View {
        Button {
            onSelect(genre)
            dismiss()
        } label: {
            HStack {
                Text(genre.title).foregroundStyle(.primary)
                Spacer()
                if genre.id == selectedId {
                    Image(systemName: "checkmark").foregroundStyle(Theme.accent)
                }
            }
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(genre.id == selectedId ? .isSelected : [])
    }
}
