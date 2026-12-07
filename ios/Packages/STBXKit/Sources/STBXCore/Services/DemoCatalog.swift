import Foundation

/// App-Store-compliant Showcase catalog using open-license / Apple test HLS streams
/// (Apple BipBop, Mux Test Stream, Blender Open Movies). Zero commercial broadcaster URLs.
public enum DemoCatalog {
    public static let defaultDemoProfileId = "demo-profile"
    public static let defaultDemoPortalURL = "http://demo.stbx-iptv.internal:8080/c/"
    public static let defaultDemoMac = "00:1A:79:B8:3F:12"

    public static let genres: [StalkerGenre] = [
        StalkerGenre(id: "all", title: "All Channels", alias: "all"),
        StalkerGenre(id: "sports", title: "Sports", alias: "sports"),
        StalkerGenre(id: "news", title: "News & Live", alias: "news"),
        StalkerGenre(id: "uhd", title: "4K UHD", alias: "uhd"),
        StalkerGenre(id: "cinema", title: "Cinema", alias: "cinema")
    ]

    public static let channels: [StalkerChannel] = [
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

    public static let vodCategories: [StalkerGenre] = [
        StalkerGenre(id: "all", title: "All Movies", alias: "all"),
        StalkerGenre(id: "vod-sci-fi", title: "Sci-Fi & Action", alias: "sci-fi"),
        StalkerGenre(id: "vod-animation", title: "Animation", alias: "animation")
    ]

    public static let movies: [StalkerChannel] = [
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
    ]

    public static let seriesCategories: [StalkerGenre] = [
        StalkerGenre(id: "all", title: "All Series", alias: "all"),
        StalkerGenre(id: "series-orig", title: "STBX Originals", alias: "originals")
    ]

    public static let series: [StalkerChannel] = [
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
    ]

    public static func demoSeriesSeasons(for seriesId: String) -> [StalkerSeriesSeason] {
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

    public static func demoEPG(for channelId: String) -> [StalkerEPGProgram] {
        let now = Date().timeIntervalSince1970
        let hour: TimeInterval = 3600
        return [
            StalkerEPGProgram(
                id: "\(channelId)-epg-1",
                chId: channelId,
                name: "Live Studio Broadcast",
                descr: "Continuous high-definition broadcast feed with live commentary and analytics.",
                startTimestamp: now - 1200,
                stopTimestamp: now + 2400,
                category: "Live"
            ),
            StalkerEPGProgram(
                id: "\(channelId)-epg-2",
                chId: channelId,
                name: "Prime Time Feature",
                descr: "In-depth coverage and highlights from around the league.",
                startTimestamp: now + 2400,
                stopTimestamp: now + 2400 + hour,
                category: "Sports"
            ),
            StalkerEPGProgram(
                id: "\(channelId)-epg-3",
                chId: channelId,
                name: "Late Night Replay",
                descr: "Full-length encore presentation in 4K HDR.",
                startTimestamp: now + 2400 + hour,
                stopTimestamp: now + 2400 + (2 * hour),
                category: "Replay"
            )
        ]
    }
}
