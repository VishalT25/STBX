import AVFoundation
import AVKit
import Foundation
import MediaPlayer
import Observation
import SwiftUI

@MainActor
@Observable
final class PlaybackCoordinator: NSObject {
    var currentChannel: StalkerChannel?
    var previousChannel: StalkerChannel?
    var activeEpisode: StalkerSeriesEpisode?
    var currentMediaType: MediaType = .live

    var isPlaying: Bool = false
    private(set) var phase = PlaybackPhase.ready
    var isFullScreenPresented: Bool = false
    var isBuffering: Bool { phase == .loading }

    var currentTime: Double = 0
    var duration: Double = 0
    var playbackRate: Float = 1.0
    var volume: Float = 1.0
    var isMuted: Bool = false
    var aspectRatio: AspectRatioMode = .fit
    var bufferMode: BufferMode = .balanced

    var telemetry = PlayerTelemetry()
    /// Diagnostics (access log, buffer, resolution) are only sampled while someone is looking.
    @ObservationIgnored var isTelemetryVisible = false
    private(set) var subtitles = SubtitleState.off
    private(set) var embeddedSubtitles: [AVMediaSelectionOption] = []
    /// Ranked online files for the current language, and which one is showing.
    private(set) var onlineMatches: [SubtitleResult] = []
    private(set) var matchIndex = 0
    private(set) var selectedEmbedded: AVMediaSelectionOption?
    @ObservationIgnored private var subtitleCues: [SubtitleCue] = []
    @ObservationIgnored private var subtitleTask: Task<Void, Never>?
    @ObservationIgnored private var relink: (@MainActor () async -> URL?)?
    @ObservationIgnored private var attempts = 0
    var activeSubtitleText: String = ""
    var subtitleStyle = SubtitleStyle()


    var player: AVPlayer?
    let cast = CastController()
    /// The portal's own address for what's playing, which a TV can fetch for itself.
    @ObservationIgnored private var sourceURL: URL?
    private(set) var pipController: AVPictureInPictureController?
    private var pipDelegate: PiPDelegate?
    /// Why Picture in Picture didn't start, for the player to show.
    var pipProblem: String?

    private var currentMacAddress: String = DemoCatalog.defaultDemoMac
    private var timeObserverToken: Any?
    private var statusObservation: NSKeyValueObservation?
    private var rateObservation: NSKeyValueObservation?
    private var sleepTimerTask: Task<Void, Never>?
    private var lastProgressSaveTime: Double = 0

    var onSaveWatchProgress: ((StalkerChannel, Double, Double) -> Void)?
    var onScrobble: ((ScrobbleAction, StalkerChannel, StalkerSeriesEpisode?, Double) -> Void)?
    private var lastScrobble: ScrobbleAction?
    var onNextTrack: (() -> Void)?
    var onPreviousTrack: (() -> Void)?

    override init() {
        super.init()
        // The playback session is claimed on first play, not at launch: claiming it at launch
        // stopped the user's music the moment the app opened.
        configureRemoteCommands()
        cast.onStatus = { [weak self] in self?.follow($0) }
        cast.onEnd = { [weak self] failed in
            Task { @MainActor [weak self] in
                // A TV that never played hands the video back; one taken over just ends it.
                if failed { await self?.resumeLocally() } else { self?.stopAndClear() }
            }
        }
    }

    var hasActiveSession: Bool {
        currentChannel != nil && (player != nil || cast.device != nil)
    }

    func configureAudioSession() {
        let session = AVAudioSession.sharedInstance()
        try? session.setCategory(.playback, mode: .moviePlayback, policy: .longFormVideo)
        // Lets surround and Atmos through to AirPods spatial audio and AirPlay receivers.
        try? session.setSupportsMultichannelContent(true)
        try? session.setActive(true)
        guard routeObserver == nil else { return }
        routeObserver = NotificationCenter.default.addObserver(
            forName: AVAudioSession.routeChangeNotification, object: nil, queue: .main
        ) { [weak self] _ in
            Task { @MainActor [weak self] in await self?.followRoute() }
        }
    }

    /// A bridged stream has to change address when AirPlay starts or stops.
    private func followRoute() async {
        guard let local = bridged, let playing = (player?.currentItem?.asset as? AVURLAsset)?.url else { return }
        let airPlay = AVAudioSession.sharedInstance().currentRoute.outputs.contains { $0.portType == .airPlay }
        let load = loadCount
        let wanted = await AudioBridge.shared.address(of: local, forAirPlay: airPlay)
        guard load == loadCount, wanted != playing else { return }
        let hadTrack = selectedEmbedded != nil
        let position = currentMediaType == .live ? nil : player?.currentTime().seconds
        setupPlayer(with: wanted, mediaType: currentMediaType, resumeSeconds: position, identified: false)
        if hadTrack { startSubtitles() }
    }

    private var loadCount = 0
    /// Set while what's playing comes from the local bridge.
    @ObservationIgnored private var bridged: URL?
    @ObservationIgnored private var routeObserver: (any NSObjectProtocol)?

    func load(
        streamURL: URL,
        channel: StalkerChannel,
        mediaType: MediaType,
        macAddress: String,
        resumeSeconds: Double? = nil,
        resumeFraction: Double? = nil,
        episode: StalkerSeriesEpisode? = nil,
        relink: (@MainActor () async -> URL?)? = nil
    ) async {
        self.relink = relink
        attempts = 0
        if let existing = currentChannel, existing.id != channel.id, mediaType == .live {
            previousChannel = existing
        }

        configureAudioSession()
        report(.stop)
        self.resumeFraction = resumeFraction
        // Stop the old stream first, so its position can't be saved under the new title.
        tearDownObservers()
        player?.replaceCurrentItem(with: nil)
        loadCount += 1
        let load = loadCount
        currentChannel = channel
        activeEpisode = episode
        currentMediaType = mediaType
        currentMacAddress = macAddress
        phase = .loading
        activeSubtitleText = ""
        resetSubtitles()
        duration = 0
        embeddedSubtitles = []
        selectedEmbedded = nil
        subtitleStyle.syncOffsetSec = 0

        sourceURL = streamURL
        // While casting only the TV fetches the stream: providers allow one at a time.
        if cast.device != nil, let media = castMedia(startAt: resumeSeconds ?? 0) {
            cast.load(media)
            return
        }
        let playURL = await PortalStream.prepared(streamURL)
        guard load == loadCount else { return }   // something else was picked meanwhile
        setupPlayer(with: playURL, mediaType: mediaType, resumeSeconds: resumeSeconds)
        if mediaType != .live {
            startSubtitles()
        }
    }

    private var resumeFraction: Double?

    // MARK: - Casting

    private func castMedia(startAt: Double) -> CastMedia? {
        guard let sourceURL, let channel = currentChannel else { return nil }
        let name = ChannelBrandingParser.parse(channel).cleanName
        return CastMedia(url: sourceURL, title: name, isLive: currentMediaType == .live, startAt: startAt)
    }

    func startCasting(to device: CastDevice) {
        guard let media = castMedia(startAt: currentMediaType == .live ? 0 : currentTime) else { return }
        loadCount += 1
        tearDownObservers()
        player?.replaceCurrentItem(with: nil)
        player = nil
        resetSubtitles()
        phase = .ready
        cast.start(on: device, playing: media)
    }

    func stopCasting() async {
        cast.stop()
        await resumeLocally()
    }

    private func resumeLocally() async {
        guard let sourceURL, player == nil, currentChannel != nil else { return }
        let load = loadCount
        let url = await PortalStream.prepared(sourceURL)
        guard load == loadCount else { return }
        setupPlayer(with: url, mediaType: currentMediaType, resumeSeconds: currentMediaType == .live ? nil : currentTime)
        if currentMediaType != .live { startSubtitles() }
    }

    /// The TV's position stands in for the local player's.
    private func follow(_ status: CastStatus) {
        isPlaying = status.isPlaying
        guard currentMediaType != .live else { return }
        currentTime = status.time
        if status.duration > 0 { duration = status.duration }
        report(status.isPlaying ? .start : .pause)
        if duration > 0, abs(currentTime - lastProgressSaveTime) >= 15 { persistProgress(at: currentTime) }
    }

    /// Tells whoever is keeping watch history. Repeats and a stop with nothing started are dropped.
    private func report(_ action: ScrobbleAction) {
        guard action != lastScrobble, action == .start || lastScrobble != nil,
              currentMediaType != .live, let channel = currentChannel, duration > 0 else { return }
        lastScrobble = action == .stop ? nil : action
        onScrobble?(action, channel, activeEpisode, currentTime / duration * 100)
    }

    /// One retry with a fresh link and a plain request; then say what the server sent.
    private func recover(from error: Error?, url: URL, mediaType: MediaType, resumeSeconds: Double?) async {
        let channel = currentChannel?.id
        // 'fmt?': usually MP2 audio. Convert it on the device and carry on.
        if (error as NSError?)?.code == 1_718_449_215, url.path != bridged?.path,
           let converted = try? await AudioBridge.shared.playlist(for: url) {
            guard currentChannel?.id == channel else { return }
            setupPlayer(with: converted, mediaType: mediaType, resumeSeconds: resumeSeconds, identified: false)
            return
        }
        // `relink` hands out the next thing to try, then nil.
        if attempts < 4, let fresh = await relink?() {
            attempts += 1
            let playable = await PortalStream.prepared(fresh)
            guard currentChannel?.id == channel else { return }
            setupPlayer(with: playable, mediaType: mediaType, resumeSeconds: resumeSeconds, identified: false)
            return
        }
        let report = await PortalStream.diagnose(url, error: error)
        guard currentChannel?.id == channel else { return }
        phase = .failed("\(PortalStream.explain(error))\n\n\(report)")
    }

    private func setupPlayer(with url: URL, mediaType: MediaType, resumeSeconds: Double?, identified: Bool = true) {
        tearDownObservers()

        let item = PortalStream.item(url: url, macAddress: currentMacAddress, identified: identified)
        // Live on "Balanced" leaves buffering to iOS: forcing a target stretched channel start
        // from 2 seconds to 20 on providers that serve 8-second segments.
        if mediaType != .live || bufferMode != .balanced {
            item.preferredForwardBufferDuration = bufferMode.preferredForwardBufferDuration
        }
        item.canUseNetworkResourcesForLiveStreamingWhilePaused = true

        let avPlayer: AVPlayer
        if let existing = self.player {
            existing.replaceCurrentItem(with: item)
            avPlayer = existing
        } else {
            avPlayer = AVPlayer(playerItem: item)
            avPlayer.allowsExternalPlayback = true
            avPlayer.usesExternalPlaybackWhileExternalScreenIsActive = true
            self.player = avPlayer
        }

        avPlayer.volume = isMuted ? 0 : volume
        // An Apple TV can't reach this phone's loopback; `followRoute` moves it to the network.
        if bridged?.path != url.path { bridged = url.host() == "127.0.0.1" ? url : nil }
        avPlayer.allowsExternalPlayback = url.host() != "127.0.0.1"
        // Ask to play now. Waiting for `readyToPlay` first deadlocks on live streams that only
        // become ready once something is playing them: a spinner forever.
        avPlayer.play()
        if bridged != nil { Task { await followRoute() } }

        statusObservation = item.observe(\.status, options: [.new]) { [weak self] observedItem, _ in
            Task { @MainActor [weak self] in
                guard let self else { return }
                switch observedItem.status {
                case .readyToPlay:
                    self.phase = .ready
                    let length = observedItem.duration.seconds
                    let elsewhere = self.resumeFraction.flatMap { length.isFinite ? $0 * length : nil }
                    self.resumeFraction = nil
                    if let resumeSeconds = resumeSeconds ?? elsewhere, resumeSeconds > 15, mediaType != .live {
                        let target = CMTime(seconds: resumeSeconds, preferredTimescale: 600)
                        await self.player?.seek(to: target)
                    }
                    self.player?.play()
                    self.player?.rate = self.playbackRate
                    self.updateNowPlayingInfo()
                case .failed:
                    await self.recover(from: observedItem.error, url: url, mediaType: mediaType, resumeSeconds: resumeSeconds)
                default:
                    break
                }
            }
        }

        rateObservation = avPlayer.observe(\.rate, options: [.new]) { [weak self] p, _ in
            Task { @MainActor [weak self] in
                guard let self else { return }
                self.isPlaying = p.rate > 0
                self.report(p.rate > 0 ? .start : .pause)
                self.updateNowPlayingInfo()
            }
        }

        // Live needs only the lag readout (1 Hz). VOD needs a scrubber and subtitle timing (4 Hz).
        // The observer is delivered on the main queue, so no per-tick Task hop.
        let interval = CMTime(seconds: mediaType == .live ? 1.0 : 0.25, preferredTimescale: 600)
        timeObserverToken = avPlayer.addPeriodicTimeObserver(forInterval: interval, queue: .main) { [weak self] cmTime in
            MainActor.assumeIsolated {
                self?.handlePeriodicTick(cmTime: cmTime)
            }
        }
    }

    private func handlePeriodicTick(cmTime: CMTime) {
        guard let player, let item = player.currentItem else { return }
        let secs = cmTime.seconds.isFinite ? cmTime.seconds : 0
        let isLive = currentMediaType == .live

        // @Observable notifies on every set, equal or not; only write what changed.
        if !isLive {
            if currentTime != secs { currentTime = secs }
            let itemDuration = item.duration.seconds
            let newDuration = (itemDuration.isFinite && itemDuration > 0) ? itemDuration : 0
            if duration != newDuration { duration = newDuration }
            // Playback usually starts before the length is known.
            if lastScrobble == nil, player.rate > 0 { report(.start) }
        }

        if !subtitleCues.isEmpty {
            let text = SubtitleEngine.activeCueText(
                in: subtitleCues,
                at: secs,
                syncOffsetSec: subtitleStyle.syncOffsetSec
            )
            if activeSubtitleText != text { activeSubtitleText = text }
        } else if !activeSubtitleText.isEmpty {
            activeSubtitleText = ""
        }

        if !isLive, duration > 0, abs(secs - lastProgressSaveTime) >= 15.0 {
            persistProgress(at: secs)
        }

        var next = telemetry
        if isLive, let seekable = item.seekableTimeRanges.last?.timeRangeValue {
            let liveEdge = seekable.start.seconds + seekable.duration.seconds
            // Whole seconds: the UI only cares whether lag crosses a threshold.
            next.liveLagSec = max(0, (liveEdge - secs).rounded())
        } else {
            next.liveLagSec = 0
        }

        if isTelemetryVisible {
            if let range = item.loadedTimeRanges.first?.timeRangeValue {
                next.bufferDurationSec = max(0, range.start.seconds + range.duration.seconds - secs)
            }
            if let event = item.accessLog()?.events.last {
                next.bitrateMbps = event.indicatedBitrate / 1_000_000
                next.droppedFrames = event.numberOfDroppedVideoFrames
            }
            let size = item.presentationSize
            if size.width > 0 && size.height > 0 {
                next.resolutionLabel = "\(Int(size.width))×\(Int(size.height))"
            }
        }
        if next != telemetry { telemetry = next }
    }

    private func persistProgress(at secs: Double) {
        guard currentMediaType != .live, let ch = currentChannel, duration > 0 else { return }
        lastProgressSaveTime = secs
        onSaveWatchProgress?(ch, secs, duration)
    }

    func attachPiP(to layer: AVPlayerLayer) {
        guard AVPictureInPictureController.isPictureInPictureSupported() else { return }
        if pipController?.playerLayer === layer { return }
        let controller = AVPictureInPictureController(playerLayer: layer)
        controller?.canStartPictureInPictureAutomaticallyFromInline = true
        let delegate = PiPDelegate { [weak self] reason in self?.pipProblem = reason }
        controller?.delegate = delegate
        pipDelegate = delegate
        self.pipController = controller
    }

    func togglePiP() {
        guard let pipController else {
            pipProblem = "This device doesn't offer Picture in Picture here."
            return
        }
        if pipController.isPictureInPictureActive {
            pipController.stopPictureInPicture()
            return
        }
        // iOS only allows it for an active playback session, and takes a moment to agree.
        configureAudioSession()
        Task {
            for _ in 0..<20 where !pipController.isPictureInPicturePossible {
                try? await Task.sleep(for: .milliseconds(100))
            }
            if pipController.isPictureInPicturePossible {
                pipController.startPictureInPicture()
            } else {
                let size = player?.currentItem?.presentationSize ?? .zero
                let ready = player?.currentItem?.status == .readyToPlay
                pipProblem = "iOS won't allow it for this stream yet. (ready: \(ready ? "yes" : "no"), video: \(Int(size.width))×\(Int(size.height)), audio: \(AVAudioSession.sharedInstance().category.rawValue.replacingOccurrences(of: "AVAudioSessionCategory", with: "")))"
            }
        }
    }

    // MARK: - Transport Controls

    func play() {
        if cast.device != nil { return cast.setPlaying(true) }
        player?.play()
        player?.rate = playbackRate
    }

    func pause() {
        if cast.device != nil {
            persistProgress(at: currentTime)
            return cast.setPlaying(false)
        }
        player?.pause()
        if let t = player?.currentTime().seconds, t.isFinite { persistProgress(at: t) }
    }

    func togglePlayPause() {
        if isPlaying {
            pause()
        } else {
            play()
        }
    }

    /// `precise: false` lands on the nearest keyframe: cheap enough to follow a finger.
    /// Exact seeks force a decode from the previous keyframe and stutter when queued.
    func seek(to seconds: Double, precise: Bool = true) {
        if cast.device != nil {
            currentTime = max(0, seconds)
            return cast.seek(to: seconds)
        }
        guard let player else { return }
        let target = CMTime(seconds: max(0, seconds), preferredTimescale: 600)
        let tolerance: CMTime = precise ? .zero : CMTime(seconds: 2, preferredTimescale: 600)
        player.seek(to: target, toleranceBefore: tolerance, toleranceAfter: tolerance)
        if currentTime != seconds { currentTime = max(0, seconds) }
    }

    func skip(by delta: Double) {
        seek(to: currentTime + delta)
    }

    func setRate(_ rate: Float) {
        playbackRate = rate
        if isPlaying {
            player?.rate = rate
        }
    }

    func toggleMute() {
        isMuted.toggle()
        player?.volume = isMuted ? 0 : volume
    }

    func jumpToLive() {
        guard let item = player?.currentItem,
              let seekable = item.seekableTimeRanges.last?.timeRangeValue else {
            play()
            return
        }
        let liveEdge = seekable.start.seconds + seekable.duration.seconds - 1.0
        if liveEdge.isFinite && liveEdge > 0 {
            seek(to: liveEdge)
        }
        play()
    }

    func cycleAspectRatio() {
        let all = AspectRatioMode.allCases
        if let idx = all.firstIndex(of: aspectRatio) {
            aspectRatio = all[(idx + 1) % all.count]
        }
    }

    func setSleepTimer(minutes: Int?) {
        sleepTimerTask?.cancel()
        guard let minutes else { return }
        sleepTimerTask = Task {
            try? await Task.sleep(for: .seconds(minutes * 60))
            if !Task.isCancelled { pause() }
        }
    }

    func stopAndClear() {
        report(.stop)
        loadCount += 1
        if player?.currentItem != nil, let t = player?.currentTime().seconds, t.isFinite { persistProgress(at: t) }
        if cast.device != nil {
            persistProgress(at: currentTime)
            cast.stop()
        }
        tearDownObservers()
        player?.pause()
        player = nil
        currentChannel = nil
        activeEpisode = nil
        isPlaying = false
        isFullScreenPresented = false
        MPNowPlayingInfoCenter.default().nowPlayingInfo = nil
    }

    private func tearDownObservers() {
        if let token = timeObserverToken, let player {
            player.removeTimeObserver(token)
        }
        timeObserverToken = nil
        statusObservation?.invalidate()
        statusObservation = nil
        rateObservation?.invalidate()
        rateObservation = nil
    }

    // MARK: - Lock Screen & Control Center

    private func configureRemoteCommands() {
        let center = MPRemoteCommandCenter.shared()
        center.playCommand.addTarget { [weak self] _ in
            Task { @MainActor in self?.play() }
            return .success
        }
        center.pauseCommand.addTarget { [weak self] _ in
            Task { @MainActor in self?.pause() }
            return .success
        }
        center.togglePlayPauseCommand.addTarget { [weak self] _ in
            Task { @MainActor in self?.togglePlayPause() }
            return .success
        }
        center.skipForwardCommand.preferredIntervals = [10]
        center.skipForwardCommand.addTarget { [weak self] _ in
            Task { @MainActor in self?.skip(by: 10) }
            return .success
        }
        center.skipBackwardCommand.preferredIntervals = [10]
        center.skipBackwardCommand.addTarget { [weak self] _ in
            Task { @MainActor in self?.skip(by: -10) }
            return .success
        }
        center.nextTrackCommand.addTarget { [weak self] _ in
            Task { @MainActor in self?.onNextTrack?() }
            return .success
        }
        center.previousTrackCommand.addTarget { [weak self] _ in
            Task { @MainActor in self?.onPreviousTrack?() }
            return .success
        }
    }

    private func updateNowPlayingInfo() {
        guard let ch = currentChannel else { return }
        var info: [String: Any] = [
            MPMediaItemPropertyTitle: activeEpisode.map { "S\($0.seasonNumber)E\($0.episodeNumber) • \($0.name)" } ?? ch.name,
            MPMediaItemPropertyArtist: activeEpisode != nil ? ch.name : ChannelBrandingParser.parse(ch).displayInfo,
            MPNowPlayingInfoPropertyIsLiveStream: currentMediaType == .live,
            MPNowPlayingInfoPropertyPlaybackRate: isPlaying ? playbackRate : 0.0,
            MPNowPlayingInfoPropertyElapsedPlaybackTime: currentTime
        ]
        if duration > 0 {
            info[MPMediaItemPropertyPlaybackDuration] = duration
        }
        MPNowPlayingInfoCenter.default().nowPlayingInfo = info
    }

    // MARK: - Subtitles

    /// The language the viewer last chose; nil when they turned subtitles off.
    var preferredSubtitleLanguage: String? {
        get { UserDefaults.standard.string(forKey: "stbx_subtitle_language") }
        set { UserDefaults.standard.set(newValue, forKey: "stbx_subtitle_language") }
    }

    /// What to search for: the show or film name, plus season and episode when there is one.
    var subtitleQuery: (title: String, season: Int?, episode: Int?) {
        (currentChannel?.name ?? "", activeEpisode?.seasonNumber, activeEpisode?.episodeNumber)
    }

    func turnOffSubtitles() {
        preferredSubtitleLanguage = nil
        resetSubtitles()
        selectEmbedded(nil)
    }

    /// Loads the best online match in `language`; the viewer never has to read file names.
    func useOnlineSubtitles(language: String) {
        preferredSubtitleLanguage = language
        let query = subtitleQuery
        apply(name: SubtitleLanguage.named(language)) { [weak self] in
            // Once the video is going, its frame rate is known, which tells releases apart.
            for _ in 0..<40 where (self?.duration ?? 0) <= 0 {
                try await Task.sleep(for: .milliseconds(250))
            }
            let track = self?.player?.currentItem?.tracks.map { Double($0.currentVideoFrameRate) }.max()
            let matches = try await SubtitleService.shared.search(
                title: query.title, year: self?.currentChannel?.year, season: query.season, episode: query.episode,
                language: language, frameRate: track.flatMap { $0 > 0 ? $0 : nil }
            )
            try Task.checkCancellation()
            guard !matches.isEmpty else {
                throw StalkerError.notFound("No \(SubtitleLanguage.named(language)) subtitles found for this title.")
            }
            self?.onlineMatches = matches
            return try await SubtitleService.shared.cues(for: matches[0])
        }
    }

    /// The next best file, for when this one is out of step.
    func tryNextSubtitles() {
        guard onlineMatches.count > 1, let language = preferredSubtitleLanguage else { return }
        let matches = onlineMatches
        let next = (matchIndex + 1) % matches.count
        subtitleStyle.syncOffsetSec = 0
        apply(name: SubtitleLanguage.named(language)) { [weak self] in
            self?.onlineMatches = matches
            self?.matchIndex = next
            return try await SubtitleService.shared.cues(for: matches[next])
        }
    }

    /// A subtitle file the viewer picked from Files.
    func useSubtitles(file: URL) {
        apply(name: file.lastPathComponent) {
            let scoped = file.startAccessingSecurityScopedResource()
            defer { if scoped { file.stopAccessingSecurityScopedResource() } }
            let cues = SubtitleEngine.parseCues(from: SubtitleEngine.decode(try Data(contentsOf: file)))
            guard !cues.isEmpty else { throw StalkerError.decodingError("That file has no readable subtitles.") }
            return cues
        }
    }

    /// The viewer's pick of a track inside the video.
    func chooseEmbedded(_ option: AVMediaSelectionOption) {
        if let language = SubtitleLanguage.all.first(where: { SubtitleLanguage.matches($0.code, locale: option.locale) }) {
            preferredSubtitleLanguage = language.code
        }
        selectEmbedded(option)
    }

    private func selectEmbedded(_ option: AVMediaSelectionOption?) {
        if option != nil { resetSubtitles() }
        selectedEmbedded = option
        guard let item = player?.currentItem else { return }
        Task {
            guard let group = try? await item.asset.loadMediaSelectionGroup(for: .legible) else { return }
            item.select(option, in: group)
        }
    }

    /// Every load goes through here, so a newer choice (or a new video) cancels the older one.
    private func apply(name: String, load: @escaping @MainActor () async throws -> [SubtitleCue]) {
        resetSubtitles()
        selectEmbedded(nil)
        subtitles = .loading
        subtitleTask = Task {
            do {
                let cues = try await load()
                guard !Task.isCancelled else { return }
                subtitleCues = cues
                subtitles = .on(name)
            } catch {
                guard !Task.isCancelled else { return }
                subtitles = .failed(error.localizedDescription)
            }
        }
    }

    private func resetSubtitles() {
        subtitleTask?.cancel()
        subtitleCues = []
        onlineMatches = []
        matchIndex = 0
        activeSubtitleText = ""
        subtitles = .off
    }

    /// Lists the tracks inside the video, then turns subtitles on in the viewer's language if they
    /// had them on: from the video when it has that language, otherwise online.
    private func startSubtitles() {
        guard let item = player?.currentItem else { return }
        let load = loadCount
        Task {
            let group = try? await item.asset.loadMediaSelectionGroup(for: .legible)
            guard load == loadCount else { return }
            embeddedSubtitles = group?.options ?? []
            guard let language = preferredSubtitleLanguage, subtitles == .off else { return }
            if let own = embeddedSubtitles.first(where: { SubtitleLanguage.matches(language, locale: $0.locale) }) {
                selectEmbedded(own)
            } else {
                useOnlineSubtitles(language: language)
            }
        }
    }
}

private final class PiPDelegate: NSObject, AVPictureInPictureControllerDelegate {
    private let failed: @MainActor @Sendable (String) -> Void

    init(failed: @escaping @MainActor @Sendable (String) -> Void) {
        self.failed = failed
    }

    func pictureInPictureController(
        _ controller: AVPictureInPictureController,
        failedToStartPictureInPictureWithError error: any Error
    ) {
        let reason = error.localizedDescription
        Task { @MainActor [failed] in failed(reason) }
    }
}
