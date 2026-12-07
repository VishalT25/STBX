import STBXCore
import SwiftUI

/// Seasons down, episodes across, each square coloured by its score. Tap one to see it.
struct EpisodeRatingsChart: View {
    let scores: [EpisodeScore]
    /// Nil when the portal doesn't carry that episode.
    let play: (EpisodeScore) -> (() -> Void)?

    @State private var selected: EpisodeScore?

    private var seasons: [(number: Int, episodes: [EpisodeScore])] {
        Dictionary(grouping: scores, by: \.season)
            .map { ($0.key, $0.value.sorted { $0.number < $1.number }) }
            .sorted { $0.0 < $1.0 }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            detail(selected ?? scores.max { $0.rating < $1.rating }, isBest: selected == nil)

            ScrollView(.horizontal, showsIndicators: false) {
                Grid(horizontalSpacing: 5, verticalSpacing: 5) {
                    ForEach(seasons, id: \.number) { season in
                        GridRow {
                            Text("S\(season.number)")
                                .stbxFont(.caption, weight: .semibold)
                                .foregroundStyle(.secondary)
                            ForEach(season.episodes) { score in
                                Button {
                                    selected = score
                                } label: {
                                    Text(String(format: "%.1f", score.rating))
                                        .font(.caption.weight(.bold))
                                        .monospacedDigit()
                                        .foregroundStyle(.white)
                                        .frame(width: 40, height: 40)
                                        .background(Self.color(score.rating), in: RoundedRectangle(cornerRadius: 9, style: .continuous))
                                        .overlay {
                                            RoundedRectangle(cornerRadius: 9, style: .continuous)
                                                .strokeBorder(.white, lineWidth: selected == score ? 2 : 0)
                                        }
                                }
                                .buttonStyle(.plain)
                                .accessibilityLabel("Season \(score.season), episode \(score.number), rated \(String(format: "%.1f", score.rating))")
                            }
                        }
                    }
                }
                .padding(2)
            }
            .sensoryFeedback(.selection, trigger: selected)

            HStack(spacing: 14) {
                ForEach([(8.5, "8.5+"), (8.0, "8.0+"), (7.5, "7.5+"), (7.0, "7.0+"), (0.0, "Under 7")], id: \.1) { floor, label in
                    HStack(spacing: 5) {
                        RoundedRectangle(cornerRadius: 3).fill(Self.color(floor)).frame(width: 11, height: 11)
                        Text(label).stbxFont(.caption2).foregroundStyle(.secondary)
                    }
                }
            }

            Text("Episode ratings from TVmaze.")
                .stbxFont(.caption2)
                .foregroundStyle(.secondary)
        }
    }

    @ViewBuilder
    private func detail(_ score: EpisodeScore?, isBest: Bool) -> some View {
        if let score {
            HStack(spacing: 12) {
                VStack(alignment: .leading, spacing: 3) {
                    Text(score.name)
                        .stbxFont(.headline)
                        .lineLimit(2)
                    Text("\(isBest ? "Highest rated · " : "")Season \(score.season), Episode \(score.number) · \(String(format: "%.1f", score.rating))")
                        .stbxFont(.subheadline)
                        .foregroundStyle(.secondary)
                }
                Spacer()
                if let action = play(score) {
                    Button("Play", systemImage: "play.fill", action: action)
                        .labelStyle(.iconOnly)
                        .stbxGlassButton(prominent: true)
                }
            }
        }
    }

    private static func color(_ rating: Double) -> Color {
        switch rating {
        case 8.5...: Color(red: 0.05, green: 0.46, blue: 0.30)
        case 8.0..<8.5: Color(red: 0.28, green: 0.55, blue: 0.22)
        case 7.5..<8.0: Color(red: 0.62, green: 0.52, blue: 0.08)
        case 7.0..<7.5: Color(red: 0.72, green: 0.38, blue: 0.06)
        default: Color(red: 0.65, green: 0.16, blue: 0.18)
        }
    }
}
