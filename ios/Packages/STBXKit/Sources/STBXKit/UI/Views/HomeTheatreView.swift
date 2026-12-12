import SwiftUI

struct HomeTheatreView: View {
    @Bindable var appState: STBXAppState
    @Environment(\.horizontalSizeClass) private var widthClass
    @Environment(\.verticalSizeClass) private var heightClass

    /// Roomy in both directions: an iPad, not a phone turned sideways.
    private var sizeClass: UserInterfaceSizeClass? { heightClass == .compact ? .compact : widthClass }

    private var heroChannel: StalkerChannel? {
        // Feature what's playing only when it's live; a movie isn't a "Watch Live" hero.
        (appState.playback.currentMediaType == .live ? appState.playback.currentChannel : nil)
            ?? appState.liveChannels.first(where: { $0.tvGenreId == "sports" })
            ?? appState.liveChannels.first
    }

    private var sportsChannels: [StalkerChannel] {
        appState.liveChannels.filter {
            ($0.tvGenreId ?? "").localizedCaseInsensitiveContains("sport")
                || ChannelBrandingParser.parse($0).isEvent
        }
    }

    private var hdChannels: [StalkerChannel] {
        appState.liveChannels.filter(\.hd)
    }

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 28) {
                if appState.isDemoActive {
                    demoCard
                }

                if let hero = heroChannel {
                    heroBillboard(channel: hero)
                }

                if !appState.watchProgress.isEmpty {
                    continueWatchingShelf
                }

                if !sportsChannels.isEmpty {
                    liveChannelShelf(title: "Sports", channels: Array(sportsChannels.prefix(12)))
                }

                if !hdChannels.isEmpty {
                    liveChannelShelf(title: "In HD", channels: Array(hdChannels.prefix(12)))
                }

                if !appState.library.movies.isEmpty {
                    posterShelf(title: "Movies", items: Array(appState.library.movies.prefix(15)))
                }

                if !appState.library.series.isEmpty {
                    posterShelf(title: "Series", items: Array(appState.library.series.prefix(15)))
                }
            }
            .padding(.bottom, 32)
        }
        .background(appState.themeStore.canvasTone.backgroundColor)
        .stbxSoftTopScrollEdge()
        .navigationTitle("Home")
        .navigationBarTitleDisplayMode(.large)
        .toolbar {
            STBXBrandToolbarItem()
            ToolbarItem(placement: .topBarTrailing) {
                PortalProfileToolbarMenu(appState: appState)
            }
        }
        .refreshable {
            await appState.loadAllCatalogs()
        }
    }

    /// The demo has to say it is one, and where the viewer's own details go.
    private var demoCard: some View {
        VStack(alignment: .leading, spacing: 12) {
            VStack(alignment: .leading, spacing: 4) {
                Text("You're in the demo")
                    .stbxFont(.headline)
                Text("These are sample channels. Set up your portal to watch your own.")
                    .stbxFont(.subheadline)
                    .foregroundStyle(.secondary)
                    .fixedSize(horizontal: false, vertical: true)
            }
            HStack(spacing: 10) {
                Button {
                    appState.showOnboarding = true
                } label: {
                    Text("Set Up Portal")
                        .stbxFont(.subheadline, weight: .semibold)
                        .padding(.horizontal, 6)
                }
                .stbxGlassButton(prominent: true)

                Button {
                    Task { await appState.exitDemo() }
                } label: {
                    Text("Exit Demo")
                        .stbxFont(.subheadline, weight: .semibold)
                        .padding(.horizontal, 6)
                }
                .stbxGlassButton(prominent: false)
            }
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .background(.fill.quaternary, in: RoundedRectangle(cornerRadius: 20, style: .continuous))
        .padding(.horizontal, 16)
        .padding(.top, 8)
    }

    @ViewBuilder
    private func heroBillboard(channel: StalkerChannel) -> some View {
        let info = ChannelBrandingParser.parse(channel)
        let isFav = appState.isFavorite(channel.id)

        ZStack(alignment: .bottomLeading) {
            ZStack(alignment: .topTrailing) {
                Theme.placeholder
                Artwork(url: channel.logo, contentMode: .fit)
                    .frame(width: 120, height: 90)
                    .padding(24)
            }
            .frame(height: heightClass == .compact ? 210 : sizeClass == .regular ? 380 : 300)

            LinearGradient(
                colors: [.clear, appState.themeStore.canvasTone.backgroundColor.opacity(0.92)],
                startPoint: .top,
                endPoint: .bottom
            )

            VStack(alignment: .leading, spacing: 12) {
                Text(info.cleanName)
                    .stbxFont(.display)
                    .lineLimit(2)

                Text([channel.number.map { "Channel \($0)" }, info.displayInfo].compactMap { $0 }.joined(separator: " · "))
                    .stbxFont(.subheadline)
                    .foregroundStyle(.secondary)
                    .lineLimit(2)

                STBXGlassContainer(spacing: 12) {
                    Button {
                        Task { await appState.playChannel(channel, mediaType: .live) }
                    } label: {
                        Label("Watch Live", systemImage: "play.fill")
                            .stbxFont(.subheadline, weight: .semibold)
                            .padding(.horizontal, 6)
                            .padding(.vertical, 4)
                    }
                    .stbxGlassButton(prominent: true)

                    Button {
                        appState.toggleFavorite(channel, mediaType: .live)
                    } label: {
                        Label(isFav ? "Saved" : "Save", systemImage: isFav ? "bookmark.fill" : "bookmark")
                            .stbxFont(.subheadline, weight: .semibold)
                            .padding(.horizontal, 6)
                            .padding(.vertical, 4)
                    }
                    .stbxGlassButton(prominent: false)
                }
            }
            .padding(20)
        }
        .clipShape(RoundedRectangle(cornerRadius: 24, style: .continuous))
        .padding(.horizontal, 16)
        .padding(.top, 8)
    }

    private var continueWatchingShelf: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Continue Watching")
                .stbxFont(.title3, weight: .bold)
                .padding(.horizontal, 16)

            ScrollView(.horizontal, showsIndicators: false) {
                LazyHStack(spacing: 14) {
                    ForEach(appState.watchProgress) { prog in
                        Button {
                            Task { await appState.resume(prog) }
                        } label: {
                            VStack(alignment: .leading, spacing: 6) {
                                ZStack(alignment: .bottomLeading) {
                                    Theme.placeholder
                                    Artwork(url: appState.library.byID[prog.mediaID]?.logo ?? prog.coverURL)
                                    LinearGradient(colors: [.clear, .black.opacity(0.85)], startPoint: .center, endPoint: .bottom)
                                    VStack(alignment: .leading) {
                                        Spacer()
                                        Text(prog.title)
                                            .stbxFont(.subheadline, weight: .semibold)
                                            .lineLimit(1)
                                        Text(prog.episodeNumber.map { "S\(prog.seasonNumber ?? 1) E\($0) · " + (prog.percentage > 0 ? "\(Int(prog.percentage.rounded()))% watched" : "Up next") }
                                            ?? "\(Int(prog.percentage.rounded()))% watched")
                                            .stbxFont(.caption2)
                                            .monospacedDigit()
                                            .foregroundStyle(.secondary)
                                    }
                                    .padding(12)

                                    GeometryReader { geo in
                                        Rectangle()
                                            .fill(Theme.accent)
                                            .frame(width: geo.size.width * min(1, prog.percentage / 100), height: 3)
                                            .frame(maxHeight: .infinity, alignment: .bottom)
                                    }
                                }
                                .frame(width: sizeClass == .regular ? 280 : 230, height: sizeClass == .regular ? 158 : 130)
                                .clipShape(RoundedRectangle(cornerRadius: 16, style: .continuous))
                            }
                        }
                        .buttonStyle(.plain)
                    }
                }
                .scrollTargetLayout()
                .padding(.horizontal, 16)
            }
            .scrollTargetBehavior(.viewAligned)
        }
    }

    private func liveChannelShelf(title: String, channels: [StalkerChannel]) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(title)
                .stbxFont(.title3, weight: .bold)
                .padding(.horizontal, 16)

            ScrollView(.horizontal, showsIndicators: false) {
                LazyHStack(spacing: 14) {
                    ForEach(channels) { ch in
                        ChannelCardView(
                            channel: ch,
                            isActive: appState.playback.currentChannel?.id == ch.id,
                            isFavorite: appState.isFavorite(ch.id),
                            onTap: {
                                Task { await appState.playChannel(ch, mediaType: .live) }
                            },
                            onToggleFavorite: {
                                appState.toggleFavorite(ch, mediaType: .live)
                            },
                            onShowEPG: {
                                appState.selectedTab = .live
                            }
                        )
                        .frame(width: sizeClass == .regular ? 280 : 240)
                    }
                }
                .scrollTargetLayout()
                .padding(.horizontal, 16)
            }
            .scrollTargetBehavior(.viewAligned)
        }
    }

    private func posterShelf(title: String, items: [UnifiedMediaItem]) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(title)
                .stbxFont(.title3, weight: .bold)
                .padding(.horizontal, 16)

            ScrollView(.horizontal, showsIndicators: false) {
                LazyHStack(spacing: 14) {
                    ForEach(items) { item in
                        NavigationLink {
                            if item.isSeries {
                                SeriesDetailView(appState: appState, media: item)
                            } else {
                                MovieDetailView(appState: appState, media: item)
                            }
                        } label: {
                            PosterCardView(
                                item: item,
                                progressPercent: appState.progressFor(mediaId: item.primaryEdition.id)?.percentage
                            )
                            .frame(width: sizeClass == .regular ? 168 : 136)
                        }
                        .buttonStyle(.plain)
                    }
                }
                .scrollTargetLayout()
                .padding(.horizontal, 16)
            }
            .scrollTargetBehavior(.viewAligned)
        }
    }
}
