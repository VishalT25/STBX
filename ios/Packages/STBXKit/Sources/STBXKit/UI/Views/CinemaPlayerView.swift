import AVFoundation
import SwiftUI
import UniformTypeIdentifiers

struct CinemaPlayerView: View {
    @Bindable var appState: STBXAppState
    @Environment(\.dismiss) private var dismiss
    @Environment(\.horizontalSizeClass) private var sizeClass
    @Environment(\.verticalSizeClass) private var heightClass

    @State private var showControls: Bool = true
    @State private var hideTask: Task<Void, Never>?
    @State private var showStats: Bool = false
    @State private var showSubtitles: Bool = false
    @State private var showEPG: Bool = false
    @State private var epgPrograms: [StalkerEPGProgram]?
    @State private var dragOffsetY: CGFloat = 0

    private var playback: PlaybackCoordinator {
        appState.playback
    }

    var body: some View {
        Group {
            if let device = playback.cast.device {
                CastRemoteView(appState: appState, device: device)
            } else {
                localPlayer
            }
        }
        .onAppear { playback.cast.discover() }
        .onDisappear { playback.cast.stopDiscovering() }
    }

    private var localPlayer: some View {
        ZStack {
            Color.black.ignoresSafeArea()

            AVPlayerSurfaceView(
                player: playback.player,
                aspectRatio: playback.aspectRatio,
                onLayerReady: { layer in
                    playback.attachPiP(to: layer)
                }
            )
            .ignoresSafeArea()
            .scaleEffect(max(0.85, 1.0 - (dragOffsetY / 1200)))
            .offset(y: max(0, dragOffsetY))
            .allowsHitTesting(false)

            // One gesture surface. The old double-tap seek zones sat above the video and swallowed
            // every single tap, so once the controls auto-hid on a movie they could not come back.
            GeometryReader { geo in
                Color.clear
                    .contentShape(Rectangle())
                    .gesture(tapGesture(width: geo.size.width))
                    .simultaneousGesture(dismissDrag)
            }
            .ignoresSafeArea()

            // With controls up, the play button carries the spinner.
            if playback.isBuffering && !showControls {
                ProgressView()
                    .controlSize(.large)
                    .tint(.white)
            }

            if case .failed(let errorMessage) = playback.phase {
                VStack(spacing: 12) {
                    Image(systemName: "exclamationmark.triangle.fill")
                        .font(.largeTitle)
                        .foregroundStyle(.yellow)
                    Text(errorMessage)
                        .stbxFont(.subheadline)
                        .multilineTextAlignment(.center)
                        .foregroundStyle(.white)
                    Button("Close Player") { dismiss() }
                        .stbxGlassButton(prominent: true)
                }
                .padding(24)
                .stbxClearGlassSurface(in: RoundedRectangle(cornerRadius: 20, style: .continuous))
                .padding()
            }

            // Subtitle overlay
            if !playback.activeSubtitleText.isEmpty {
                VStack {
                    if playback.subtitleStyle.position == .top {
                        subtitlePill
                            .padding(.top, showControls ? 84 : 24)
                        Spacer()
                    } else {
                        Spacer()
                        subtitlePill
                            .padding(.bottom, showControls ? 150 : (playback.subtitleStyle.position == .raised ? 84 : 36))
                    }
                }
                .padding(.horizontal, 24)
                .allowsHitTesting(false)
            }

            if showControls {
                controlsOverlay
                    .transition(.opacity)
            }

            // A card over the picture rather than a sheet: it fits either orientation and the
            // stream stays in view while you read it.
            if showStats {
                StatsCard(telemetry: playback.telemetry) { showStats = false }
                    .padding(.horizontal, 20)
                    .padding(.top, 72)
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topLeading)
                    .transition(.opacity)
            }
        }
        .alert("Picture in Picture", isPresented: Binding(
            get: { playback.pipProblem != nil },
            set: { if !$0 { playback.pipProblem = nil } }
        )) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(playback.pipProblem ?? "")
        }
        .preferredColorScheme(.dark)
        .statusBarHidden(!showControls)
        .onAppear {
            scheduleAutoHide()
        }
        .sheet(isPresented: $showSubtitles) {
            SubtitleCustomizerSheet(playback: playback)
                .presentationDetents([.medium, .large])
        }
        .sheet(isPresented: $showEPG) {
            if let ch = playback.currentChannel {
                EPGGuideView(channel: ch, programs: epgPrograms)
                    .presentationDetents([.medium, .large])
            }
        }
        .onChange(of: showStats, initial: true) { _, visible in
            playback.isTelemetryVisible = visible
        }
    }

    private func toggleControls() {
        withAnimation(.smooth(duration: 0.25)) { showControls.toggle() }
        if showControls { scheduleAutoHide() }
    }

    /// Live: a single tap toggles controls with no delay. VOD: a double tap on either half skips
    /// 10 seconds, and a single tap (once the double tap is ruled out) toggles controls.
    private func tapGesture(width: CGFloat) -> AnyGesture<Void> {
        let single = TapGesture().onEnded { toggleControls() }
        guard playback.currentMediaType != .live else { return AnyGesture(single) }
        let double = SpatialTapGesture(count: 2).onEnded { value in
            playback.skip(by: value.location.x < width / 2 ? -10 : 10)
            if showControls { scheduleAutoHide() }
        }
        return AnyGesture(double.exclusively(before: single).map { _ in () })
    }

    private var dismissDrag: some Gesture {
        DragGesture(minimumDistance: 24)
            .onChanged { value in
                if value.translation.height > 0 { dragOffsetY = value.translation.height }
            }
            .onEnded { value in
                if value.translation.height > 120 {
                    dismiss()
                } else {
                    withAnimation(.smooth(duration: 0.3)) { dragOffsetY = 0 }
                }
            }
    }

    private var isLive: Bool { playback.currentMediaType == .live }

    /// Transport in the middle where thumbs rest, title and scrubber at the bottom, everything
    /// occasional behind one menu. Scrims instead of boxes, so the picture stays the subject.
    private var controlsOverlay: some View {
        ZStack {
            // Clear glass needs a dimmed picture behind it, or white controls vanish on bright frames.
            Color.black.opacity(0.35)
                .ignoresSafeArea()
                .allowsHitTesting(false)

            VStack(spacing: 0) {
                LinearGradient(colors: [.black.opacity(0.6), .clear], startPoint: .top, endPoint: .bottom)
                    .frame(height: 140)
                Spacer()
                LinearGradient(colors: [.clear, .black.opacity(0.75)], startPoint: .top, endPoint: .bottom)
                    .frame(height: 220)
            }
            .ignoresSafeArea()
            .allowsHitTesting(false)

            VStack(spacing: 0) {
                topBar
                Spacer()
                bottomBar
            }
            // Sideways, the title and scrubber use the whole width.
            .frame(maxWidth: heightClass == .compact ? .infinity : 720)
            .padding(.horizontal, 20)
            .padding(.vertical, 12)

            transport
        }
        .foregroundStyle(.white)
    }

    private var topBar: some View {
        HStack(spacing: 12) {
            circleButton("chevron.down", label: "Minimize player") { dismiss() }
            Spacer()
            CastMenu(appState: appState)
            AirPlayRoutePicker(tint: UIColor(Theme.accent))
                .frame(width: 48, height: 48)
                .stbxClearGlassSurface(in: Circle())
            circleButton("pip.enter", label: "Picture in Picture") { playback.togglePiP() }
            optionsMenu
        }
    }

    private var transport: some View {
        STBXGlassContainer(spacing: 36) {
            if isLive {
                circleButton("backward.end.fill", label: "Previous channel", size: 60) {
                    Task { await appState.zapChannel(delta: -1) }
                }
            } else {
                circleButton("gobackward.10", label: "Back 10 seconds", size: 60) {
                    playback.skip(by: -10)
                    scheduleAutoHide()
                }
            }

            Button {
                playback.togglePlayPause()
                scheduleAutoHide()
            } label: {
                Group {
                    if playback.isBuffering {
                        ProgressView().controlSize(.large).tint(.white)
                    } else {
                        Image(systemName: playback.isPlaying ? "pause.fill" : "play.fill")
                            .font(.system(size: 34, weight: .semibold))
                            .contentTransition(.symbolEffect(.replace))
                    }
                }
                .frame(width: 84, height: 84)
                .contentShape(Circle())
            }
            .buttonStyle(.plain)
            .stbxClearGlassSurface(in: Circle())
            .accessibilityLabel(playback.isPlaying ? "Pause" : "Play")

            if isLive {
                circleButton("forward.end.fill", label: "Next channel", size: 60) {
                    Task { await appState.zapChannel(delta: 1) }
                }
            } else {
                circleButton("goforward.10", label: "Forward 10 seconds", size: 60) {
                    playback.skip(by: 10)
                    scheduleAutoHide()
                }
            }
        }
    }

    private var bottomBar: some View {
        VStack(alignment: .leading, spacing: 12) {
            if let ch = playback.currentChannel {
                let info = ChannelBrandingParser.parse(ch)
                VStack(alignment: .leading, spacing: 2) {
                    Text(playback.activeEpisode?.name ?? info.cleanName)
                        .stbxFont(.title3, weight: .bold)
                        .lineLimit(2)
                    Text(subtitleLine(for: ch, info: info))
                        .stbxFont(.subheadline)
                        .foregroundStyle(.white.opacity(0.7))
                        .lineLimit(1)
                }
                .accessibilityElement(children: .combine)
            }

            if isLive {
                liveActions
            } else {
                ScrubberRow(playback: playback) { isScrubbing in
                    if isScrubbing { hideTask?.cancel() } else { scheduleAutoHide() }
                }
            }
        }
        .frame(maxWidth: .infinity, alignment: .leading)
    }

    private func subtitleLine(for channel: StalkerChannel, info: ParsedEventInfo) -> String {
        if let episode = playback.activeEpisode {
            return "\(channel.name) · Season \(episode.seasonNumber), Episode \(episode.episodeNumber)"
        }
        if isLive {
            return [channel.number.map { "Channel \($0)" }, info.displayInfo].compactMap { $0 }.joined(separator: " · ")
        }
        return channel.year ?? ""
    }

    private var liveActions: some View {
        let behind = playback.telemetry.liveLagSec > 15
        return HStack(spacing: 10) {
            Button {
                showEPG = true
                if let ch = playback.currentChannel {
                    epgPrograms = nil
                    Task { epgPrograms = await appState.fetchEPG(for: ch.id) }
                }
            } label: {
                Label("Guide", systemImage: "calendar").stbxFont(.subheadline, weight: .semibold)
            }
            .stbxGlassButton()

            if playback.previousChannel != nil {
                Button {
                    Task { await appState.recallLastChannel() }
                } label: {
                    Label("Last Channel", systemImage: "arrow.uturn.backward").stbxFont(.subheadline, weight: .semibold)
                }
                .stbxGlassButton()
            }

            Spacer()

            if behind {
                Button {
                    playback.jumpToLive()
                } label: {
                    Text("Jump to Live").stbxFont(.subheadline, weight: .semibold)
                }
                .stbxGlassButton(prominent: true)
            } else {
                Text("Live")
                    .stbxFont(.subheadline, weight: .semibold)
                    .foregroundStyle(.white.opacity(0.7))
            }
        }
    }

    private var optionsMenu: some View {
        Menu {
            if !isLive {
                Button("Subtitles", systemImage: "captions.bubble") { showSubtitles = true }
                Menu("Speed", systemImage: "speedometer") {
                    ForEach([Float(0.75), 1.0, 1.25, 1.5, 2.0], id: \.self) { rate in
                        Button {
                            playback.setRate(rate)
                        } label: {
                            let name = String(format: "%.2gx", rate)
                            if rate == playback.playbackRate {
                                Label(name, systemImage: "checkmark")
                            } else {
                                Text(name)
                            }
                        }
                    }
                }
            }
            Button("Aspect: \(playback.aspectRatio.rawValue)", systemImage: "aspectratio") {
                playback.cycleAspectRatio()
            }
            Menu("Sleep Timer", systemImage: "moon.zzz") {
                Button("Off") { playback.setSleepTimer(minutes: nil) }
                ForEach([15, 30, 45, 60], id: \.self) { mins in
                    Button("\(mins) minutes") { playback.setSleepTimer(minutes: mins) }
                }
            }
            Button(playback.isMuted ? "Unmute" : "Mute", systemImage: playback.isMuted ? "speaker.slash" : "speaker.wave.2") {
                playback.toggleMute()
            }
            Button("Stream Info", systemImage: "waveform.path.ecg") { showStats = true }
        } label: {
            Image(systemName: "ellipsis")
                .font(.body.weight(.semibold))
                .frame(width: 48, height: 48)
                .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .stbxClearGlassSurface(in: Circle())
        // Keep controls up while the menu is open.
        .simultaneousGesture(TapGesture().onEnded { hideTask?.cancel() })
        .accessibilityLabel("Playback options")
    }

    private func circleButton(
        _ symbol: String,
        label: String,
        size: CGFloat = 48,
        action: @escaping () -> Void
    ) -> some View {
        Button(action: action) {
            Image(systemName: symbol)
                .font(.system(size: size * 0.38, weight: .semibold))
                .frame(width: size, height: size)
                .contentShape(Circle())
        }
        .buttonStyle(.plain)
        .stbxClearGlassSurface(in: Circle())
        .accessibilityLabel(label)
    }

    private var subtitlePill: some View {
        let fg: Color = {
            switch playback.subtitleStyle.color {
            case .white: return .white
            case .yellow: return .yellow
            case .cyan: return .cyan
            case .green: return .green
            }
        }()
        let fontSize: CGFloat = {
            switch playback.subtitleStyle.size {
            case .sm: return 14
            case .md: return 17
            case .lg: return 21
            case .xl: return 25
            }
        }()

        return Text(playback.activeSubtitleText)
            .font(.system(size: fontSize, weight: .semibold))
            .foregroundStyle(fg)
            .multilineTextAlignment(.center)
            .padding(.horizontal, 14)
            .padding(.vertical, 8)
            .background(
                playback.subtitleStyle.background == .none
                    ? Color.clear
                    : (playback.subtitleStyle.background == .box ? Color.black.opacity(0.85) : Color.black.opacity(0.55)),
                in: RoundedRectangle(cornerRadius: 10, style: .continuous)
            )
    }

    private func scheduleAutoHide() {
        hideTask?.cancel()
        let timeout = appState.themeStore.controlsTimeoutSeconds
        guard timeout < 30 else { return }
        hideTask = Task {
            try? await Task.sleep(for: .seconds(timeout))
            if !Task.isCancelled && playback.isPlaying {
                withAnimation(.easeOut(duration: 0.25)) {
                    showControls = false
                }
            }
        }
    }

}

struct SubtitleCustomizerSheet: View {
    @Bindable var playback: PlaybackCoordinator
    @Environment(\.dismiss) private var dismiss
    @State private var isImporting = false

    private var language: String { playback.preferredSubtitleLanguage ?? "eng" }

    private var isOff: Bool { playback.subtitles == .off && playback.selectedEmbedded == nil }

    var body: some View {
        NavigationStack {
            Form {
                Section {
                    choice("Off", selected: isOff) { playback.turnOffSubtitles() }
                    ForEach(playback.embeddedSubtitles, id: \.self) { option in
                        choice(option.displayName, selected: playback.selectedEmbedded == option) {
                            playback.chooseEmbedded(option)
                        }
                    }
                    online
                    Picker("Language", selection: Binding(
                        get: { language },
                        set: { playback.useOnlineSubtitles(language: $0) }
                    )) {
                        ForEach(SubtitleLanguage.all) { Text($0.name).tag($0.code) }
                    }
                } footer: {
                    if case .failed(let reason) = playback.subtitles { Text(reason).stbxFont(.footnote) }
                }

                if case .on = playback.subtitles {
                    Section(styled: "Not Quite Right?") {
                        if playback.onlineMatches.count > 1 {
                            Button {
                                playback.tryNextSubtitles()
                            } label: {
                                LabeledContent("Try Another", value: "\(playback.matchIndex + 1) of \(playback.onlineMatches.count)")
                            }
                        }
                        Stepper {
                            LabeledContent("Delay", value: String(format: "%+.1f s", 0 - playback.subtitleStyle.syncOffsetSec))
                        } onIncrement: {
                            playback.subtitleStyle.syncOffsetSec -= 0.5
                        } onDecrement: {
                            playback.subtitleStyle.syncOffsetSec += 0.5
                        }
                    }
                }

                Section {
                    NavigationLink("Appearance") { appearance }
                    Button("Open a Subtitle File") { isImporting = true }
                }
            }
            .navigationTitle("Subtitles")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) { Button("Done") { dismiss() } }
            }
            .fileImporter(
                isPresented: $isImporting,
                allowedContentTypes: ["srt", "vtt"].compactMap { UTType(filenameExtension: $0) } + [.plainText]
            ) { result in
                if case .success(let url) = result { playback.useSubtitles(file: url) }
            }
        }
    }

    /// One row for the viewer's language: tap, and the best match loads.
    @ViewBuilder
    private var online: some View {
        let name = SubtitleLanguage.named(language)
        switch playback.subtitles {
        case .loading:
            LabeledContent("Finding subtitles") { ProgressView() }
        case .on(let current):
            choice(current, selected: true) {}
        case .off, .failed:
            choice(playback.embeddedSubtitles.isEmpty ? name : "\(name) (online)", selected: false) {
                playback.useOnlineSubtitles(language: language)
            }
        }
    }

    private var appearance: some View {
        Form {
            Picker("Text Color", selection: $playback.subtitleStyle.color) {
                ForEach(SubtitleStyle.ColorPreset.allCases, id: \.self) { Text($0.rawValue.capitalized).tag($0) }
            }
            Picker("Size", selection: $playback.subtitleStyle.size) {
                ForEach(SubtitleStyle.SizePreset.allCases, id: \.self) { Text($0.rawValue.uppercased()).tag($0) }
            }
            Picker("Position", selection: $playback.subtitleStyle.position) {
                ForEach(SubtitleStyle.PositionPreset.allCases, id: \.self) { Text($0.rawValue.capitalized).tag($0) }
            }
            Picker("Background", selection: $playback.subtitleStyle.background) {
                ForEach(SubtitleStyle.BackgroundPreset.allCases, id: \.self) { Text($0.rawValue.capitalized).tag($0) }
            }
        }
        .navigationTitle("Appearance")
    }

    private func choice(_ title: String, selected: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            HStack {
                Text(title).foregroundStyle(Color.primary)
                Spacer()
                if selected { Image(systemName: "checkmark").fontWeight(.semibold) }
            }
        }
    }
}

struct StatsCard: View {
    let telemetry: PlayerTelemetry
    let onClose: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 6) {
            HStack {
                Text("Stream Stats")
                    .stbxFont(.subheadline, weight: .semibold)
                    .accessibilityAddTraits(.isHeader)
                Spacer()
                Button(action: onClose) {
                    Image(systemName: "xmark")
                        .font(.footnote.weight(.bold))
                        .frame(width: 44, height: 32)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel("Close stream stats")
            }
            row("Engine", telemetry.engineLabel)
            row("Resolution", telemetry.resolutionLabel)
            // Many live streams don't declare a bitrate.
            row("Bitrate", telemetry.bitrateMbps > 0 ? String(format: "%.2f Mbps", telemetry.bitrateMbps) : "—")
            row("Buffer", String(format: "%.1f s", telemetry.bufferDurationSec))
            row("Dropped frames", "\(max(0, telemetry.droppedFrames))")
            if telemetry.liveLagSec > 0 {
                row("Behind live", String(format: "%.1f s", telemetry.liveLagSec))
            }
        }
        .foregroundStyle(.white)
        .padding(.leading, 14)
        .padding(.trailing, 14)
        .padding(.top, 6)
        .padding(.bottom, 12)
        .frame(width: 230)
        .background(.black.opacity(0.72), in: RoundedRectangle(cornerRadius: 16, style: .continuous))
    }

    private func row(_ title: String, _ value: String) -> some View {
        HStack {
            Text(title).foregroundStyle(.white.opacity(0.65))
            Spacer()
            Text(value).monospacedDigit()
        }
        .stbxFont(.caption)
        .accessibilityElement(children: .combine)
    }
}

/// The only part of the player that reads the clock, so 4 Hz time updates redraw this row
/// rather than the whole player.
private struct ScrubberRow: View {
    let playback: PlaybackCoordinator
    let onScrubbing: (Bool) -> Void
    @State private var scrubTime: Double?

    var body: some View {
        if playback.duration > 0 {
            let shown = scrubTime ?? playback.currentTime
            HStack(spacing: 10) {
                Text(Self.clock(shown))
                    .stbxFont(.caption, weight: .medium)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.85))
                Slider(
                    value: Binding(
                        get: { shown },
                        set: { value in
                            scrubTime = value
                            playback.seek(to: value, precise: false)
                        }
                    ),
                    in: 0...max(1, playback.duration),
                    onEditingChanged: { editing in
                        onScrubbing(editing)
                        if !editing, let target = scrubTime {
                            playback.seek(to: target, precise: true)
                            scrubTime = nil
                        }
                    }
                )
                .accessibilityLabel("Playback position")
                Text(Self.clock(playback.duration))
                    .stbxFont(.caption, weight: .medium)
                    .monospacedDigit()
                    .foregroundStyle(.white.opacity(0.85))
            }
        }
    }

    static func clock(_ seconds: Double) -> String {
        guard seconds.isFinite, seconds >= 0 else { return "0:00" }
        let t = Int(seconds)
        let h = t / 3600, m = (t % 3600) / 60, s = t % 60
        return h > 0 ? String(format: "%d:%02d:%02d", h, m, s) : String(format: "%d:%02d", m, s)
    }
}
