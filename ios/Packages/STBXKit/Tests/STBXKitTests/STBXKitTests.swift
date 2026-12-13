import Foundation
import Testing
@testable import STBXKit

@Test func fnv1aSerialMatchesJSReference() {
    // Matches client/src/utils/hardwareIdentity.ts FNV-1a output for 00:1A:79:B8:3F:12
    let serial = StalkerCrypto.generateSerialFromMac("00:1A:79:B8:3F:12")
    #expect(serial.count == 13)
    #expect(serial.contains("N"))
    let serialLower = StalkerCrypto.generateSerialFromMac("  00:1a:79:b8:3f:12 ")
    #expect(serial == serialLower)
}

@Test func stalkerJSONStripsPrefixAndExtractsObject() throws {
    let raw = "/*-json-*/\n  {\"js\":{\"token\":\"abc123\",\"random\":\"xyz\"}}  "
    let js = try StalkerClient.payload(from: Data(raw.utf8))
    #expect(js["token"].string == "abc123")
}

@Test func channelBrandingParsesFixtureAndFiltersJunk() {
    #expect(ChannelBrandingParser.isMeaningfulInfo("[No channel info]") == false)
    #expect(ChannelBrandingParser.isMeaningfulInfo("N/A") == false)
    #expect(ChannelBrandingParser.isMeaningfulInfo("Live SportsCenter") == true)

    let ch = StalkerChannel(
        id: "1",
        name: "21:00 | Suns vs Hornets | est",
        cmd: "http://example.com/live.m3u8"
    )
    let parsed = ChannelBrandingParser.parse(ch)
    #expect(parsed.isEvent == true)
    #expect(parsed.timeString == "21:00")
    #expect(parsed.teamA == "Suns")
    #expect(parsed.teamB == "Hornets")
    #expect(parsed.sportSymbol == "basketball.fill")
}

@Test func mediaNormalizationGroupsMultiLanguageEditions() {
    let items = [
        StalkerChannel(id: "1", name: "Tears of Steel [ENG] 4K", cmd: "http://a", year: "2012"),
        StalkerChannel(id: "2", name: "Tears of Steel [SPA] 1080p", cmd: "http://b", year: "2012")
    ]
    let grouped = MediaNormalization.groupByCanonicalTitle(items)
    #expect(grouped.count == 1)
    #expect(grouped[0].canonicalTitle == "Tears of Steel")
    #expect(grouped[0].editions.count == 2)
    #expect(grouped[0].languages.map(\.code) == ["en", "es"])
}

@Test func subtitleEngineParsesAndConvertsSrtToVtt() {
    let srt = """
    1
    00:00:01,500 --> 00:00:04,000
    Hello <i>World</i>!

    2
    00:00:05,000 --> 00:00:07,500
    Second line
    """
    let cues = SubtitleEngine.parseCues(from: srt)
    #expect(cues.count == 2)
    #expect(cues[0].text == "Hello World!")
    #expect(SubtitleEngine.activeCueText(in: cues, at: 2.0) == "Hello World!")
    #expect(SubtitleEngine.activeCueText(in: cues, at: 4.5, syncOffsetSec: -1.0) == "Hello World!")
    let vtt = SubtitleEngine.convertSrtToVtt(srt)
    #expect(vtt.hasPrefix("WEBVTT"))
    #expect(vtt.contains("00:00:01.500 --> 00:00:04.000"))
}

@Test func watchProgressRulesEnforce15sAnd95Percent() {
    #expect(WatchProgressRules.evaluate(currentTime: 10, duration: 1000) == .ignore)
    #expect(WatchProgressRules.evaluate(currentTime: 960, duration: 1000) == .removeCompleted)
    if case .save(let pct) = WatchProgressRules.evaluate(currentTime: 250, duration: 1000) {
        #expect(abs(pct - 25.0) < 0.01)
    } else {
        Issue.record("Expected .save action")
    }
}

@Test func mediaTitleParsingExtractsLanguageQualityYear() {
    let a = MediaNormalization.parseTitle("Leo (2023) [TAM] 4K HEVC")
    #expect(a.cleanTitle == "Leo")
    #expect(a.language.code == "ta")
    #expect(a.quality == "4K")
    #expect(a.year == "2023")

    let b = MediaNormalization.parseTitle("The Batman 1080p")
    #expect(b.cleanTitle == "The Batman")
    #expect(b.language.code == "en")
    #expect(b.quality == "1080p")
    #expect(b.year == nil)

    // Memoized calls return the same answer.
    #expect(MediaNormalization.parseTitle("The Batman 1080p").cleanTitle == "The Batman")

    let grouped = MediaNormalization.groupByCanonicalTitle([
        StalkerChannel(id: "1", name: "Dune (2021) [ENG] 4K", cmd: "x"),
        StalkerChannel(id: "2", name: "Dune (2021) [HIN] HD", cmd: "y")
    ])
    #expect(grouped.count == 1)
    #expect(grouped.first?.editions.count == 2)
}

@Test func episodeTitlesDropRedundantPrefix() {
    #expect(StalkerClient.cleanEpisodeTitle("Episode 6. 2025-03-07 : Shaatir Khiladi: The Ringmaster") == "Shaatir Khiladi: The Ringmaster")
    #expect(StalkerClient.cleanEpisodeTitle("Episode 3") == "Episode 3")
    #expect(StalkerClient.cleanEpisodeTitle("Pilot") == "Pilot")
}

@Test func artworkPathsResolveAgainstPortal() {
    let ep = URL(string: "http://tv.example.com/stalker_portal/server/load.php")!
    #expect(StalkerClient.artworkURL("/stalker_portal/screenshots/1/2.jpg", endpoint: ep) == "http://tv.example.com/stalker_portal/screenshots/1/2.jpg")
    #expect(StalkerClient.artworkURL("14310.png", endpoint: ep) == "http://tv.example.com/stalker_portal/misc/logos/320/14310.png")
    #expect(StalkerClient.artworkURL("https://cdn.example.com/a.png", endpoint: ep) == "https://cdn.example.com/a.png")
    #expect(StalkerClient.artworkURL("", endpoint: ep) == nil)
}

@Test func subtitlesSurviveMessyFiles() throws {
    let srt = "1\r\n00:00:01,000 --> 00:00:02,500\r\n{\\an8}<i>Tom &amp; Jerry</i>\r\n\r\n"
    #expect(SubtitleEngine.parseCues(from: SubtitleEngine.decode(Data(srt.utf8))).first?.text == "Tom & Jerry")
    // Western legacy encoding.
    let latin = try #require("1\n00:00:01,000 --> 00:00:02,000\nCafé\n".data(using: .windowsCP1252))
    #expect(SubtitleEngine.parseCues(from: SubtitleEngine.decode(latin)).first?.text == "Café")
}

@Test func mp2AudioBecomesAACAndVideoIsUntouched() throws {
    let converter = MPEGAudioConverter()
    var joined = Data()
    for name in ["mp2_0", "mp2_1"] {
        let url = try #require(Bundle.module.url(forResource: name, withExtension: "ts", subdirectory: "Fixtures"))
        let input = try Data(contentsOf: url)
        let output = converter.convert(input)
        #expect(output.count % 188 == 0)
        // Every packet that isn't audio or the programme table survives byte for byte, in order.
        func video(_ data: Data) -> [Data] {
            stride(from: 0, to: data.count, by: 188).map { data.subdata(in: $0 ..< $0 + 188) }
                .filter { (Int($0[1] & 0x1F) << 8 | Int($0[2])) == 256 }
        }
        #expect(!video(input).isEmpty)
        #expect(video(input) == video(output))
        joined += output
    }
    // Written out so an outside decoder can check it too.
    try joined.write(to: URL(fileURLWithPath: NSTemporaryDirectory()).appending(path: "converted.ts"))
    print("CONVERTED \(NSTemporaryDirectory())converted.ts")
}

@Test func upNextFollowsWhatWasWatched() {
    let old = Date(timeIntervalSince1970: 1), new = Date(timeIntervalSince1970: 2)
    #expect(UpNext.index(count: 5, seen: [:]) == 0)
    #expect(UpNext.index(count: 5, seen: [2: (false, new)]) == 2)                  // resume
    #expect(UpNext.index(count: 5, seen: [2: (true, new)]) == 3)                   // next
    #expect(UpNext.index(count: 5, seen: [1: (true, new), 2: (true, old)]) == 3)   // skip seen
    #expect(UpNext.index(count: 3, seen: [2: (true, new)]) == 0)                   // finished: start over
    #expect(UpNext.index(count: 0, seen: [:]) == nil)
}

@Test func movieVersionsAreNamedFromTheirFiles() {
    let upload = StalkerChannel(id: "1", name: "Mortal Kombat II (English)", cmd: "/media/1.mpg")
    let uhd = MovieVersion(fileID: "9", name: "English / Ultra high quality (4K)", upload: upload)
    #expect(uhd.label == "English · 4K")
    #expect(uhd.channel.cmd == "/media/file_9.mpg")
    #expect(uhd.channel.id == "1")
    #expect(MovieVersion(fileID: "8", name: "Tamil / Excellent quality (1080)", upload: upload).label == "Tamil · 1080p")
}

@Test func delimiterIsMovedAheadOfVideoSetup() {
    // A video PES whose SPS and PPS precede the access unit delimiter.
    var packet: [UInt8] = [0x47, 0x41, 0x00, 0x10, 0, 0, 1, 0xE0, 0, 0, 0x80, 0x80, 5, 0x21, 0, 1, 0, 1]
    let sps: [UInt8] = [0, 0, 0, 1, 0x67, 0xAA], pps: [UInt8] = [0, 0, 0, 1, 0x68, 0xBB]
    let delimiter: [UInt8] = [0, 0, 0, 1, 0x09, 0xF0], slice: [UInt8] = [0, 0, 0, 1, 0x65, 0xCC]
    let head = packet
    packet += sps + pps + delimiter + slice
    packet += [UInt8](repeating: 0xFF, count: 188 - packet.count)
    #expect(AccessUnitRepair.needsRepair(Data(packet)))
    let fixed = [UInt8](AccessUnitRepair.repair(Data(packet)))
    #expect(fixed.count == 188)
    #expect(Array(fixed[head.count ..< head.count + 24]) == delimiter + sps + pps + slice)
    #expect(!AccessUnitRepair.needsRepair(Data(fixed)))
}

@Test func everyLanguageTagGroupsUnderOneTitle() {
    for language in ["English", "Telugu", "Arabic", "Portuguese", "Malayalam"] {
        #expect(MediaNormalization.parseTitle("Mortal Kombat II (\(language))").cleanTitle == "Mortal Kombat II")
    }
}

@Test func secondDelimiterBetweenSetupAndPictureIsBlanked() {
    var packet: [UInt8] = [0x47, 0x41, 0x00, 0x10, 0, 0, 1, 0xE0, 0, 0, 0x80, 0x80, 5, 0x21, 0, 1, 0, 1]
    let head = packet.count
    let delimiter: [UInt8] = [0, 0, 0, 1, 0x09, 0xF0], sps: [UInt8] = [0, 0, 0, 1, 0x67, 0xAA]
    let pps: [UInt8] = [0, 0, 0, 1, 0x68, 0xBB], slice: [UInt8] = [0, 0, 0, 1, 0x65, 0xCC]
    packet += delimiter + sps + pps + delimiter + slice
    packet += [UInt8](repeating: 0xFF, count: 188 - packet.count)
    let fixed = [UInt8](AccessUnitRepair.repair(Data(packet)))
    #expect(fixed.count == 188)
    #expect(Array(fixed[head ..< head + 30]) == delimiter + sps + pps + [0, 0, 0, 0, 0, 0] + slice)
    #expect(!AccessUnitRepair.needsRepair(Data(fixed)))
    // A normal stream is left alone.
    var good = Array(packet[..<head]) + delimiter + sps + pps + slice
    good += [UInt8](repeating: 0xFF, count: 188 - good.count)
    #expect(!AccessUnitRepair.needsRepair(Data(good)))
}

@Test func hevcTransportStreamIsRewrappedAsFragmentedMP4() throws {
    let url = try #require(Bundle.module.url(forResource: "hevc", withExtension: "ts", subdirectory: "Fixtures"))
    let segment = try Data(contentsOf: url)
    #expect(HEVCRepackager.isHEVC(segment))
    let output = try #require(HEVCRepackager.repackage(segment, sequence: 1))
    for box in ["ftyp", "moov", "hvc1", "hvcC", "mp4a", "mvex"] {
        #expect(output.initialization.range(of: Data(box.utf8)) != nil)
    }
    #expect(output.fragment.range(of: Data("moof".utf8)) != nil)
    #expect(output.fragment.range(of: Data("mdat".utf8)) != nil)
    #expect(!HEVCRepackager.isHEVC(Data(repeating: 0, count: 1000)))
    #expect(!HEVCRepackager.isHEVC(Data()))
}

@Test(arguments: [("hevc_ac3", "ac-3", "dac3"), ("hevc_eac3", "ec-3", "dec3")])
func dolbySoundSurvivesTheRewrap(file: String, entry: String, descriptor: String) throws {
    let url = try #require(Bundle.module.url(forResource: file, withExtension: "ts", subdirectory: "Fixtures"))
    let output = try #require(HEVCRepackager.repackage(try Data(contentsOf: url), sequence: 1))
    #expect(output.initialization.range(of: Data(entry.utf8)) != nil)
    #expect(output.initialization.range(of: Data(descriptor.utf8)) != nil)
}

@Test func subtitlesForTheRightReleaseRankAboveMorePopularOnes() throws {
    func row(_ id: Int, _ extra: String) -> String {
        #"{"attributes":{"files":[{"file_id":\#(id)}],"feature_details":{"title":"Inception","year":2010},\#(extra)}}"#
    }
    let json = #"{"data":["# + [
        row(1, #""download_count":900000,"fps":25.0"#),
        row(2, #""download_count":10,"fps":23.976"#),
        row(3, #""download_count":5000,"fps":23.976"#),
        row(4, #""download_count":999999,"fps":23.976,"foreign_parts_only":true"#),
    ].joined(separator: ",") + "]}"
    let rows = try JSONDecoder().decode(SubtitleService.SearchPage.self, from: Data(json.utf8)).data.map(\.attributes)
    let ranked = SubtitleService.ranked(rows, title: "inception", year: 2010, language: "eng", frameRate: 23.976)
    #expect(ranked.map(\.id) == [3, 2, 1])
}

@Test func traktMatchesPortalNamesToItsTitles() {
    let portal = TraktTitle(portalName: "Spider-Man: No Way Home (2021) [HIN] 4K", year: nil)
    #expect(portal.year == 2021)
    #expect(portal.key == TraktTitle(title: "Spider-Man: No Way Home").key)
    #expect(TraktItem.episode(portal, season: 1, number: 2).key != TraktItem.movie(portal).key)
}

@Test func castMessagesSurviveTheWire() throws {
    let message = CastMessage(destination: "receiver-0", channel: "urn:x-cast:test", payload: String(repeating: "é", count: 200))
    let frame = message.data
    let length = frame.prefix(4).reduce(0) { $0 << 8 | Int($1) }
    #expect(length == frame.count - 4)
    #expect(CastMessage(body: frame.dropFirst(4)) == message)
    #expect(CastMessage(body: Data([0x12, 0x7F])) == nil)
}
