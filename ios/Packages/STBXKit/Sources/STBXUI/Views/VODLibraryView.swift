import STBXCore
import SwiftUI

public enum LibraryKind: String, CaseIterable, Identifiable {
    case movies = "Movies"
    case series = "Series"

    public var id: String { rawValue }
}

/// Movies & Series: the portal's video club, browsed by category.
public struct VODLibraryView: View {
    @Bindable public var appState: STBXAppState
    @Environment(\.horizontalSizeClass) private var sizeClass
    @Environment(\.verticalSizeClass) private var heightClass

    @State private var kind: LibraryKind = .movies
    @State private var selectedLanguageCode: String = "all"

    public init(appState: STBXAppState) {
        self.appState = appState
    }

    private var columns: [GridItem] {
        let roomy = sizeClass == .regular && heightClass == .regular
        return [GridItem(.adaptive(minimum: roomy ? 156 : 108, maximum: roomy ? 200 : 140), spacing: 14)]
    }

    private var isLoading: Bool {
        kind == .movies ? appState.isLoadingVod : appState.isLoadingSeries
    }

    private var selectedCategoryId: String {
        kind == .movies ? appState.selectedVodCategoryId : appState.selectedSeriesCategoryId
    }

    /// Many portals serve series out of the VOD category list. When category names say which
    /// side they belong to, show each side only its own.
    private var categories: [StalkerGenre] {
        let all = kind == .movies ? appState.vodCategories : appState.seriesCategories
        let isSeriesName: (StalkerGenre) -> Bool = { $0.title.localizedCaseInsensitiveContains("series") }
        guard all.contains(where: isSeriesName) else { return all }
        return all.filter { $0.id == "all" || (kind == .series ? isSeriesName($0) : !isSeriesName($0)) }
    }

    private var items: [UnifiedMediaItem] {
        let pool = kind == .movies ? appState.library.movies : appState.library.series
        guard selectedLanguageCode != "all" else { return pool }
        return pool.filter { item in item.languages.contains { $0.code == selectedLanguageCode } }
    }

    public var body: some View {
        let items = items
        return ScrollView {
            LazyVStack(alignment: .leading, spacing: 0, pinnedViews: []) {
                Picker("Show", selection: $kind) {
                    ForEach(LibraryKind.allCases) { Text($0.rawValue).tag($0) }
                }
                .pickerStyle(.segmented)
                .padding(.horizontal, 16)
                .padding(.top, 4)

                if categories.count > 1 {
                    categoryChips
                }

                if isLoading && items.isEmpty {
                    ProgressView()
                        .frame(maxWidth: .infinity, minHeight: 240)
                } else if items.isEmpty {
                    ContentUnavailableView(
                        kind == .movies ? "No Movies Here" : "No Series Here",
                        systemImage: "film.stack",
                        description: Text(selectedLanguageCode == "all"
                            ? "Try another category."
                            : "Nothing in this language. Try All Languages.")
                    )
                    .padding(.top, 40)
                } else {
                    LazyVGrid(columns: columns, spacing: 18) {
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
                            }
                            .buttonStyle(.plain)
                        }
                    }
                    .padding(16)
                }

                // Sits below the grid in the lazy stack, so it appears only when scrolled to.
                // Keyed by count so a batch that adds nothing visible still asks for the next.
                if !isLoading && appState.hasMore(series: kind == .series) {
                    ProgressView()
                        .frame(maxWidth: .infinity, minHeight: 60)
                        .task(id: "\(kind.rawValue)-\(selectedCategoryId)-\(appState.vodItems.count)-\(appState.seriesItems.count)") {
                            await appState.loadMore(series: kind == .series)
                        }
                }
            }
        }
        .background(appState.themeStore.canvasTone.backgroundColor)
        .navigationTitle("Movies & Series")
        .navigationBarTitleDisplayMode(.large)
        .toolbar {
            STBXBrandToolbarItem()
            ToolbarItem(placement: .topBarTrailing) {
                Menu {
                    Picker("Language", selection: $selectedLanguageCode) {
                        ForEach(MediaNormalization.knownLanguages) { lang in
                            Text(lang.name).tag(lang.code)
                        }
                    }
                } label: {
                    Image(systemName: "globe")
                        .symbolVariant(selectedLanguageCode == "all" ? .none : .fill)
                }
                .accessibilityLabel("Language")
            }
            ToolbarItem(placement: .topBarTrailing) {
                PortalProfileToolbarMenu(appState: appState)
            }
        }
        .refreshable {
            if kind == .movies {
                await appState.loadVodCatalog()
            } else {
                await appState.loadSeriesCatalog()
            }
        }
    }

    private var categoryChips: some View {
        ScrollView(.horizontal, showsIndicators: false) {
            STBXGlassContainer(spacing: 8) {
                ForEach(categories) { category in
                    let selected = category.id == selectedCategoryId
                    Button {
                        Task {
                            if kind == .movies {
                                await appState.loadVodCatalog(categoryId: category.id)
                            } else {
                                await appState.loadSeriesCatalog(categoryId: category.id)
                            }
                        }
                    } label: {
                        Text(Self.chipTitle(category.title))
                            .stbxFont(.subheadline, weight: selected ? .semibold : .regular)
                            .padding(.horizontal, 6)
                            .padding(.vertical, 2)
                    }
                    .stbxGlassButton(prominent: selected)
                }
            }
            .padding(.horizontal, 16)
            .padding(.vertical, 12)
        }
        .scrollClipDisabled()
    }

    /// Portal category names are shouted ("ENGLISH NETFLIX SERIES"); show them in title case.
    static func chipTitle(_ raw: String) -> String {
        guard raw == raw.uppercased(), raw.contains(where: \.isLetter) else { return raw }
        return raw.capitalized
            .replacingOccurrences(of: "Hd", with: "HD")
            .replacingOccurrences(of: "Uhd", with: "UHD")
            .replacingOccurrences(of: "Tv", with: "TV")
            .replacingOccurrences(of: "Pg", with: "PG")
    }
}
