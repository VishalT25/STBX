import STBXCore
import STBXPlayer
import SwiftUI

public struct LiveTVView: View {
    @Bindable public var appState: STBXAppState
    @Environment(\.horizontalSizeClass) private var sizeClass

    @State private var isGridView: Bool = true
    @State private var showEPG: Bool = false
    @State private var epgChannel: StalkerChannel?
    @State private var epgPrograms: [StalkerEPGProgram] = []

    public init(appState: STBXAppState, initialGenreId: String? = nil) {
        self.appState = appState
        if let initialGenreId {
            appState.selectedGenreId = initialGenreId
        }
    }

    private var gridColumns: [GridItem] {
        let minWidth: CGFloat = sizeClass == .regular ? 240 : 165
        return [GridItem(.adaptive(minimum: minWidth, maximum: 320), spacing: 14)]
    }

    public var body: some View {
        VStack(spacing: 0) {
            if sizeClass == .compact && !appState.liveGenres.isEmpty {
                genreChipBar
            }

            if appState.isLoadingLive && appState.liveChannels.isEmpty {
                ProgressView("Loading Channels…")
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else if isGridView {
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
            } else {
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

                Button {
                    isGridView.toggle()
                } label: {
                    Image(systemName: isGridView ? "list.bullet" : "square.grid.2x2")
                }
                .accessibilityLabel(isGridView ? "Switch to List View" : "Switch to Grid View")

                PortalProfileToolbarMenu(appState: appState)
            }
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

    private var genreChipBar: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            HStack(spacing: 8) {
                ForEach(appState.liveGenres) { genre in
                    let selected = appState.selectedGenreId == genre.id
                    Button {
                        Task { await appState.loadLiveCatalog(genreId: genre.id) }
                    } label: {
                        Text(genre.title)
                            .stbxFont(.subheadline, weight: selected ? .semibold : .regular)
                            .padding(.horizontal, 14)
                            .padding(.vertical, 7)
                    }
                    .stbxGlassButton(prominent: selected)
                }
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 8)
        }
    }

    private func openEPG(for channel: StalkerChannel) {
        epgChannel = channel
        showEPG = true
        Task {
            epgPrograms = await appState.fetchEPG(for: channel.id)
        }
    }
}

public struct EPGGuideView: View {
    public let channel: StalkerChannel
    public let programs: [StalkerEPGProgram]
    @Environment(\.dismiss) private var dismiss

    public init(channel: StalkerChannel, programs: [StalkerEPGProgram]) {
        self.channel = channel
        self.programs = programs
    }

    public var body: some View {
        NavigationStack {
            List(programs) { prog in
                VStack(alignment: .leading, spacing: 6) {
                    HStack {
                        Text(prog.isLiveNow ? "On now · \(timeRange(prog))" : timeRange(prog))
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
                if programs.isEmpty {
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

    private static let timeFormatter: DateFormatter = {
        let f = DateFormatter()
        f.timeStyle = .short
        return f
    }()

    private func timeRange(_ prog: StalkerEPGProgram) -> String {
        let fmt = Self.timeFormatter
        let start = fmt.string(from: Date(timeIntervalSince1970: prog.startTimestamp))
        let end = fmt.string(from: Date(timeIntervalSince1970: prog.stopTimestamp))
        return "\(start) – \(end)"
    }
}
