import Foundation

/// App-Store-compliant Showcase catalog using open-license / Apple test HLS streams
/// (Apple BipBop, Mux Test Stream, Blender Open Movies). Zero commercial broadcaster URLs.
enum DemoCatalog {
    static let defaultDemoProfileId = "demo-profile"
    static let defaultDemoPortalURL = "http://demo.stbx-iptv.internal:8080/c/"
    static let defaultDemoMac = "00:1A:79:B8:3F:12"

    static let genres: [StalkerGenre] = [
        StalkerGenre(id: "all", title: "All Channels", alias: "all"),
        StalkerGenre(id: "sports", title: "Sports", alias: "sports"),
        StalkerGenre(id: "news", title: "News & Live", alias: "news"),
        StalkerGenre(id: "uhd", title: "4K UHD", alias: "uhd"),
        StalkerGenre(id: "cinema", title: "Cinema", alias: "cinema")
    ]

    static let channels: [StalkerChannel] = [
        StalkerChannel(
            id: "demo-ch-101",
            name: "STBX 4K Showcase",
            number: "101",
            cmd: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
            tvGenreId: "uhd",
            hd: true,
            curPlaying: "Big Buck Bunny • 4K HEVC Mastering Feed"
        ),
        StalkerChannel(
            id: "demo-ch-102",
            name: "21:00 | Harbour City vs Northfield | est",
            number: "102",
            cmd: "https://devstreaming-cdn.apple.com/videos/streaming/examples/img_bipbop_adv_example_fmp4/master.m3u8",
            tvGenreId: "sports",
            hd: true,
            curPlaying: "Courtside Basketball • Sample feed"
        ),
        StalkerChannel(
            id: "demo-ch-103",
            name: "19:30 | Riverside vs Eastgate",
            number: "103",
            cmd: "https://devstreaming-cdn.apple.com/videos/streaming/examples/bipbop_16x9/bipbop_16x9_variant.m3u8",
            tvGenreId: "sports",
            hd: true,
            curPlaying: "Matchday Football • Sample feed"
        ),
        StalkerChannel(
            id: "demo-ch-104",
            name: "STBX World News HD",
            number: "104",
            cmd: "https://devstreaming-cdn.apple.com/videos/streaming/examples/bipbop_16x9/bipbop_16x9_variant.m3u8",
            tvGenreId: "news",
            hd: true,
            curPlaying: "Global Markets & Evening Briefing"
        ),
        StalkerChannel(
            id: "demo-ch-105",
            name: "Blender Cinema One 4K",
            number: "105",
            cmd: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
            tvGenreId: "cinema",
            hd: true,
            curPlaying: "Sintel (Director's Cut)"
        )
    ]

    static let vodCategories: [StalkerGenre] = [
        StalkerGenre(id: "all", title: "All Movies", alias: "all"),
        StalkerGenre(id: "vod-sci-fi", title: "Sci-Fi & Action", alias: "sci-fi"),
        StalkerGenre(id: "vod-animation", title: "Animation", alias: "animation")
    ]

    private static let commons = "https://upload.wikimedia.org/wikipedia/commons/thumb/"

    /// Posters for the demo films: Blender Foundation artwork, CC BY 3.0 (credited in Settings).
    private static func withPosters(_ items: [StalkerChannel]) -> [StalkerChannel] {
        items.map { item in
            var item = item
            if item.name.hasPrefix("Tears of Steel") || item.isSeries {
                item.logo = commons + "7/70/Tos-poster.png/500px-Tos-poster.png"
            } else if item.name.hasPrefix("Sintel") {
                item.logo = commons + "8/8f/Sintel_poster.jpg/500px-Sintel_poster.jpg"
            } else if item.name.hasPrefix("Big Buck Bunny") {
                item.logo = commons + "c/c5/Big_buck_bunny_poster_big.jpg/500px-Big_buck_bunny_poster_big.jpg"
            }
            return item
        }
    }

    static let movies: [StalkerChannel] = withPosters([
        StalkerChannel(
            id: "demo-vod-1",
            name: "Tears of Steel [ENG] 4K",
            cmd: "https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8",
            tvGenreId: "vod-sci-fi",
            hd: true,
            year: "2012",
            description: "In a futuristic Amsterdam, a group of warriors and scientists gather at the Oude Kerk to stage a crucial stand.",
            ratingImdb: "7.8",
            genresStr: "Sci-Fi, Action"
        ),
        StalkerChannel(
            id: "demo-vod-2",
            name: "Tears of Steel [SPA] 1080p",
            cmd: "https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8",
            tvGenreId: "vod-sci-fi",
            hd: true,
            year: "2012",
            description: "En un Ámsterdam futurista, un grupo de guerreros y científicos luchan por el futuro.",
            ratingImdb: "7.8",
            genresStr: "Sci-Fi, Action"
        ),
        StalkerChannel(
            id: "demo-vod-3",
            name: "Sintel (2010) 4K",
            cmd: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
            tvGenreId: "vod-animation",
            hd: true,
            year: "2010",
            description: "A lonely young woman, Sintel, helps and befriends a dragon, whom she names Scales.",
            ratingImdb: "8.2",
            genresStr: "Animation, Fantasy"
        ),
        StalkerChannel(
            id: "demo-vod-4",
            name: "Big Buck Bunny (2008) 4K",
            cmd: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
            tvGenreId: "vod-animation",
            hd: true,
            year: "2008",
            description: "A large and lovable rabbit deals with three bullying rodents in an open-source animation classic.",
            ratingImdb: "7.4",
            genresStr: "Animation, Comedy"
        )
    ])

    static let seriesCategories: [StalkerGenre] = [
        StalkerGenre(id: "all", title: "All Series", alias: "all"),
        StalkerGenre(id: "series-orig", title: "STBX Originals", alias: "originals")
    ]

    static let series: [StalkerChannel] = withPosters([
        StalkerChannel(
            id: "demo-series-1",
            name: "Blender Open Anthology",
            cmd: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
            tvGenreId: "series-orig",
            hd: true,
            isSeries: true,
            year: "2024",
            description: "An anthology showcasing open-source cinema technology, HDR mastering, and adaptive HLS streaming.",
            ratingImdb: "8.6",
            genresStr: "Sci-Fi, Documentary"
        )
    ])

    static func demoSeriesSeasons(for seriesId: String) -> [StalkerSeriesSeason] {
        [
            StalkerSeriesSeason(
                id: "\(seriesId)-s1",
                seasonNumber: 1,
                name: "Season 1",
                episodes: [
                    StalkerSeriesEpisode(
                        id: "\(seriesId)-s1e1",
                        episodeNumber: 1,
                        seasonNumber: 1,
                        name: "The Dragon's Call",
                        cmd: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
                        durationSeconds: 888,
                        ratingImdb: 8.7
                    ),
                    StalkerSeriesEpisode(
                        id: "\(seriesId)-s1e2",
                        episodeNumber: 2,
                        seasonNumber: 1,
                        name: "Amsterdam 2099",
                        cmd: "https://demo.unified-streaming.com/k8s/features/stable/video/tears-of-steel/tears-of-steel.ism/.m3u8",
                        durationSeconds: 734,
                        ratingImdb: 8.4
                    ),
                    StalkerSeriesEpisode(
                        id: "\(seriesId)-s1e3",
                        episodeNumber: 3,
                        seasonNumber: 1,
                        name: "Meadow Awakening",
                        cmd: "https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8",
                        durationSeconds: 596,
                        ratingImdb: 9.1
                    )
                ]
            ),
            StalkerSeriesSeason(
                id: "\(seriesId)-s2",
                seasonNumber: 2,
                name: "Season 2",
                episodes: [
                    StalkerSeriesEpisode(
                        id: "\(seriesId)-s2e1",
                        episodeNumber: 1,
                        seasonNumber: 2,
                        name: "Adaptive Horizons",
                        cmd: "https://devstreaming-cdn.apple.com/videos/streaming/examples/img_bipbop_adv_example_fmp4/master.m3u8",
                        durationSeconds: 600,
                        ratingImdb: 8.9
                    )
                ]
            )
        ]
    }

    /// A made-up but steady schedule, so the guide has something to show in the demo.
    static func demoEPG(for channelId: String) -> [StalkerEPGProgram] {
        let shows = ["Morning Edition", "Open Movie Hour", "Behind the Frames", "The Short Cut", "Night Feature", "World Report"]
        let seed = channelId.unicodeScalars.reduce(0) { $0 + Int($1.value) }
        var start = (Date().timeIntervalSince1970 / 3600).rounded(.down) * 3600 - 3600
        return (0..<40).map { index in
            let length = TimeInterval([30, 60, 45, 90][(seed + index) % 4] * 60)
            defer { start += length }
            return StalkerEPGProgram(
                id: "\(channelId)-\(index)",
                chId: channelId,
                name: shows[(seed + index) % shows.count],
                descr: "Sample programme in the STBX demo.",
                startTimestamp: start,
                stopTimestamp: start + length
            )
        }
    }
}
