import SwiftUI

/// What the guide knows about one channel.
enum GuideRow: Equatable {
    case loading
    case loaded([StalkerEPGProgram], at: Date)
}

/// The timeline guide: channels down, time across. One scroll view moves both ways; the
/// channel column and the time ruler stay put by offsetting themselves in the renderer,
/// so scrolling costs no state updates.
struct GuideView: View {
    @Bindable var appState: STBXAppState
    @Environment(\.horizontalSizeClass) private var sizeClass
    @State private var position = ScrollPosition()
    @State private var selected: Selection?
    @State private var start = GuideMetrics.windowStart(for: Date())

    private struct Selection: Identifiable {
        let channel: StalkerChannel
        let program: StalkerEPGProgram
        var id: String { channel.id + program.id }
    }

    private var metrics: GuideMetrics {
        GuideMetrics(start: start, column: sizeClass == .regular ? 168 : 92)
    }

    var body: some View {
        // The ruler, the "now" line and the on-air highlight move once a minute.
        TimelineView(.everyMinute) { timeline in
            GeometryReader { viewport in
                ScrollView([.horizontal, .vertical]) {
                    LazyVStack(alignment: .leading, spacing: 4, pinnedViews: .sectionHeaders) {
                        Section {
                            ForEach(appState.liveChannels) { channel in
                                row(channel, now: timeline.date)
                                    .task(id: channel.id) { await appState.loadGuide(for: channel.id) }
                            }
                        } header: {
                            GuideRuler(metrics: metrics, now: timeline.date, background: background)
                        }
                    }
                    .padding(.bottom, 16)
                    // A short channel list would otherwise float in the middle of a large screen.
                    .frame(minHeight: viewport.size.height, alignment: .top)
                }
                .scrollPosition($position)
                .scrollIndicators(.hidden)
                .defaultScrollAnchor(.topLeading)
                .overlay(alignment: .bottomTrailing) {
                    Button("Now", systemImage: "clock.arrow.circlepath") { jump(to: Date()) }
                        .stbxGlassButton()
                        .padding(16)
                }
            }
        }
        .onAppear {
            start = GuideMetrics.windowStart(for: Date())
            jump(to: Date(), animated: false)
        }
        .sheet(item: $selected) { selection in
            ProgramSheet(channel: selection.channel, program: selection.program) {
                selected = nil
                play(selection.channel)
            }
            .presentationDetents([.medium])
        }
    }

    private var background: Color { appState.themeStore.canvasTone.backgroundColor }

    /// Puts `date` a little to the right of the channel column.
    private func jump(to date: Date, animated: Bool = true) {
        let x = max(0, metrics.x(date.timeIntervalSince1970) - 40)
        withAnimation(animated ? .smooth : nil) { position.scrollTo(x: x) }
    }

    private func play(_ channel: StalkerChannel) {
        Task { await appState.playChannel(channel, mediaType: .live) }
    }

    private func row(_ channel: StalkerChannel, now: Date) -> some View {
        HStack(spacing: 0) {
            channelCell(channel)
                .visualEffect { content, proxy in
                    content.offset(x: max(0, -proxy.frame(in: .scrollView).minX))
                }
                .zIndex(1)
            programs(channel, now: now)
        }
        .frame(height: GuideMetrics.rowHeight)
    }

    private func channelCell(_ channel: StalkerChannel) -> some View {
        let info = ChannelBrandingParser.parse(channel)
        let playing = appState.playback.currentChannel?.id == channel.id
        return Button {
            play(channel)
        } label: {
            VStack(spacing: 4) {
                if let logo = channel.logo {
                    Artwork(url: logo, contentMode: .fit)
                        .frame(height: 30)
                }
                Text(info.cleanName)
                    .stbxFont(.caption2, weight: .semibold)
                    .lineLimit(channel.logo == nil ? 3 : 1)
                    .multilineTextAlignment(.center)
                    .foregroundStyle(playing ? Theme.accent : .primary)
            }
            .padding(.horizontal, 6)
            .frame(width: metrics.column - 4, height: GuideMetrics.rowHeight)
            .background(.fill.tertiary, in: .rect(cornerRadius: 10))
            .padding(.trailing, 4)
            .background(background)
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Play \(info.cleanName)")
    }

    @ViewBuilder
    private func programs(_ channel: StalkerChannel, now: Date) -> some View {
        switch appState.guide[channel.id] {
        case .loaded(let all, _) where all.contains(where: { metrics.contains($0) }):
            ZStack(alignment: .leading) {
                Color.clear
                ForEach(all.filter { metrics.contains($0) }) { program in
                    cell(program, channel: channel, now: now)
                        .offset(x: metrics.x(program.startTimestamp))
                }
                nowLine(now)
            }
            .frame(width: metrics.width, height: GuideMetrics.rowHeight, alignment: .leading)
        case .loaded:
            placeholder("No guide for this channel", now: now) { play(channel) }
        case .loading, nil:
            placeholder("Loading…", now: now) { play(channel) }
        }
    }

    private func cell(_ program: StalkerEPGProgram, channel: StalkerChannel, now: Date) -> some View {
        let time = now.timeIntervalSince1970
        let onAir = program.startTimestamp <= time && time < program.stopTimestamp
        let width = max(2, metrics.x(program.stopTimestamp) - metrics.x(program.startTimestamp) - 4)
        let column = metrics.column
        return Button {
            if onAir {
                play(channel)
            } else {
                selected = Selection(channel: channel, program: program)
            }
        } label: {
            VStack(alignment: .leading, spacing: 3) {
                Text(program.name)
                    .stbxFont(.subheadline, weight: .semibold)
                    .lineLimit(1)
                Text(Date(timeIntervalSince1970: program.startTimestamp), format: .dateTime.hour().minute())
                    .stbxFont(.caption2)
                    .foregroundStyle(.secondary)
            }
            // Keeps the title readable while the start of a long programme is off screen.
            .visualEffect { content, proxy in
                let hidden = column - proxy.frame(in: .scrollView).minX + 10
                return content.offset(x: min(max(0, hidden), max(0, width - proxy.size.width - 20)))
            }
            .padding(.horizontal, 10)
            .frame(width: width, height: GuideMetrics.rowHeight, alignment: .leading)
            .background(onAir ? AnyShapeStyle(Theme.accent.opacity(0.28)) : AnyShapeStyle(.fill.quaternary))
            .clipShape(.rect(cornerRadius: 10))
            .contentShape(.rect)
        }
        .buttonStyle(.plain)
        .contextMenu {
            Button("Watch Channel", systemImage: "play.fill") { play(channel) }
            Button("Programme Details", systemImage: "info.circle") {
                selected = Selection(channel: channel, program: program)
            }
        }
        .accessibilityHint(onAir ? "On now. Plays the channel." : "Shows details")
    }

    private func placeholder(_ text: String, now: Date, action: @escaping () -> Void) -> some View {
        let column = metrics.column
        return Button(action: action) {
            Text(text)
                .stbxFont(.footnote)
                .foregroundStyle(.secondary)
                .visualEffect { content, proxy in
                    content.offset(x: max(0, -proxy.frame(in: .scrollView(axis: .horizontal)).minX + column))
                }
                .padding(.horizontal, 12)
                .frame(width: metrics.width, height: GuideMetrics.rowHeight, alignment: .leading)
                .background(.fill.quaternary, in: .rect(cornerRadius: 10))
        }
        .buttonStyle(.plain)
    }

    private func nowLine(_ now: Date) -> some View {
        Rectangle()
            .fill(Theme.accent)
            .frame(width: 2)
            .offset(x: metrics.x(now.timeIntervalSince1970))
            .allowsHitTesting(false)
    }
}

struct GuideMetrics {
    static let pointsPerMinute: CGFloat = 5
    static let rowHeight: CGFloat = 62
    static let hours = 26

    let start: TimeInterval
    /// Width of the pinned channel column.
    let column: CGFloat

    /// The half hour before the current one.
    static func windowStart(for now: Date) -> TimeInterval {
        (now.timeIntervalSince1970 / 1800).rounded(.down) * 1800 - 1800
    }

    var end: TimeInterval { start + TimeInterval(Self.hours * 3600) }
    var width: CGFloat { x(end) }

    /// Position within the programme area, clamped to the window.
    func x(_ time: TimeInterval) -> CGFloat {
        CGFloat((min(max(time, start), start + TimeInterval(Self.hours * 3600)) - start) / 60) * Self.pointsPerMinute
    }

    func contains(_ program: StalkerEPGProgram) -> Bool {
        program.stopTimestamp > start && program.startTimestamp < end
    }
}

private struct GuideRuler: View {
    let metrics: GuideMetrics
    let now: Date
    let background: Color

    var body: some View {
        HStack(spacing: 0) {
            Text(now, format: .dateTime.weekday().day())
                .stbxFont(.caption, weight: .semibold)
                .frame(width: metrics.column, height: 30)
                .background(background)
                .visualEffect { content, proxy in
                    content.offset(x: max(0, -proxy.frame(in: .scrollView).minX))
                }
                .zIndex(1)
            HStack(spacing: 0) {
                ForEach(0..<GuideMetrics.hours * 2, id: \.self) { slot in
                    Text(Date(timeIntervalSince1970: metrics.start + TimeInterval(slot * 1800)), format: .dateTime.hour().minute())
                        .stbxFont(.caption)
                        .monospacedDigit()
                        .foregroundStyle(.secondary)
                        .frame(width: 30 * GuideMetrics.pointsPerMinute, height: 30, alignment: .leading)
                }
            }
        }
        .background(background)
    }
}

private struct ProgramSheet: View {
    let channel: StalkerChannel
    let program: StalkerEPGProgram
    let watch: () -> Void

    var body: some View {
        ScrollView {
            VStack(alignment: .leading, spacing: 12) {
                Text(program.name)
                    .stbxFont(.title2, weight: .bold)
                Text("\(ChannelBrandingParser.parse(channel).cleanName) · \(program.timeRange)")
                    .stbxFont(.subheadline)
                    .foregroundStyle(.secondary)
                if let descr = program.descr, !descr.isEmpty {
                    Text(descr)
                        .stbxFont(.body)
                }
                Button(action: watch) {
                    Label("Watch Channel", systemImage: "play.fill")
                        .frame(maxWidth: .infinity)
                }
                .stbxGlassButton(prominent: true)
                .controlSize(.large)
                .padding(.top, 8)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(24)
        }
    }
}

extension StalkerEPGProgram {
    var timeRange: String {
        let style = Date.FormatStyle.dateTime.hour().minute()
        return "\(Date(timeIntervalSince1970: startTimestamp).formatted(style)) – \(Date(timeIntervalSince1970: stopTimestamp).formatted(style))"
    }
}
