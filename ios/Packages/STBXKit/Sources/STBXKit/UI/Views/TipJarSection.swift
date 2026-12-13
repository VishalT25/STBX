import StoreKit
import SwiftUI

struct TipJarSection: View {
    var body: some View {
        Section {
            NavigationLink {
                SupportView()
            } label: {
                HStack(spacing: 14) {
                    MovieTicket()
                        .frame(width: 60)
                        .rotationEffect(.degrees(-12))
                    VStack(alignment: .leading, spacing: 3) {
                        Text("Support STBX").stbxFont(.headline)
                        Text("Leave an optional tip").stbxFont(.footnote)
                            .foregroundStyle(.secondary)
                    }
                }
                .padding(.vertical, 10)
            }
            .listRowBackground(
                RadialGradient(colors: [.pink.opacity(0.35), .pink.opacity(0.08), .clear],
                               center: UnitPoint(x: 0.14, y: 0.45), startRadius: 0, endRadius: 260)
                    .background(Color(uiColor: .secondarySystemGroupedBackground))
            )
        }
    }
}

private struct SupportView: View {
    private static let ids = ["com.stbx.app.tip.small", "com.stbx.app.tip.medium", "com.stbx.app.tip.large"]

    @Environment(\.purchase) private var purchase
    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var tips: [Product]?
    @State private var selected: Product?
    @State private var buying = false
    @State private var retry = 0
    @State private var outcome: Outcome?
    @State private var errorMessage: String?

    private enum Outcome { case thanked, pending, unverified }

    var body: some View {
        GeometryReader { proxy in
            ScrollView {
                VStack(spacing: 24) {
                    TicketArtwork(level: level, thanked: outcome == .thanked)
                        .frame(height: min(238, max(140, proxy.size.height * 0.29)))
                    if let outcome {
                        receipt(outcome)
                    } else {
                        introduction
                        options
                    }
                }
                .padding(.horizontal, 22)
                .padding(.vertical, 24)
                .frame(maxWidth: 510)
                .frame(maxWidth: .infinity, minHeight: proxy.size.height)
            }
            .scrollBounceBehavior(.basedOnSize)
        }
        .background {
            RadialGradient(colors: [Color(red: 0.54, green: 0.1, blue: 0.19),
                                    Color(red: 0.18, green: 0.04, blue: 0.1),
                                    Color(red: 0.048, green: 0.04, blue: 0.065)],
                           center: UnitPoint(x: 0.5, y: 0.23), startRadius: 0, endRadius: 465)
                .ignoresSafeArea()
        }
        .environment(\.colorScheme, .dark)
        .toolbarColorScheme(.dark, for: .navigationBar)
        .navigationBarTitleDisplayMode(.inline)
        .navigationTitle("Support STBX")
        .task(id: retry) { await load() }
        .sensoryFeedback(.selection, trigger: selected?.id)
        .sensoryFeedback(.success, trigger: outcome) { _, value in value == .thanked }
        .alert("Couldn’t send tip", isPresented: Binding(
            get: { errorMessage != nil }, set: { if !$0 { errorMessage = nil } }
        )) {
            Button("OK", role: .cancel) {}
        } message: { Text(errorMessage ?? "") }
    }

    private var level: Int {
        guard let selected, let index = Self.ids.firstIndex(of: selected.id) else { return 0 }
        return index + 1
    }

    private var introduction: some View {
        VStack(spacing: 10) {
            Text("Enjoying STBX?")
                .stbxFont(.largeTitle)
                .accessibilityAddTraits(.isHeader)
            Text("A tip helps me keep building STBX. It’s a one-time purchase and unlocks no extra features.")
                .stbxFont(.body)
                .foregroundStyle(.white.opacity(0.8))
        }
        .multilineTextAlignment(.center)
    }

    @ViewBuilder private var options: some View {
        if let tips, !tips.isEmpty {
            VStack(spacing: 12) {
                ForEach(tips) { tip in
                    choice(tip)
                }
                Button {
                    guard let selected, !buying else { return }
                    buying = true
                    Task { await buy(selected) }
                } label: {
                    Group {
                        if buying {
                            ProgressView().tint(.white).accessibilityLabel("Sending tip")
                        } else if let selected {
                            Text("Send \(selected.displayPrice) tip")
                        } else {
                            Text("Choose a tip")
                        }
                    }
                    .stbxFont(.headline)
                    .frame(maxWidth: .infinity, minHeight: 38)
                }
                .stbxGlassButton(prominent: true)
                .tint(AccentPreset.bordeaux.color)
                .disabled(selected == nil)
                .padding(.top, 8)
            }
            .disabled(buying)
        } else if tips == nil {
            ProgressView("Loading tips…")
        } else {
            VStack(spacing: 16) {
                Text("Tips are unavailable in the App Store right now.")
                    .stbxFont(.body)
                    .multilineTextAlignment(.center)
                Button("Try Again") { retry += 1 }.stbxGlassButton()
            }
        }
    }

    private func choice(_ tip: Product) -> some View {
        let chosen = selected?.id == tip.id
        let shape = RoundedRectangle(cornerRadius: 22, style: .continuous)
        return Button {
            withAnimation(reduceMotion ? nil : .snappy(duration: 0.32)) { selected = tip }
        } label: {
            HStack(spacing: 12) {
                Image(systemName: chosen ? "checkmark.circle.fill" : "circle")
                    .font(.title2)
                    .foregroundStyle(chosen ? .white : .white.opacity(0.55))
                ViewThatFits(in: .horizontal) {
                    HStack {
                        Text(tip.displayName).fixedSize()
                        Spacer()
                        Text(tip.displayPrice).fixedSize()
                    }
                    VStack(alignment: .leading, spacing: 4) {
                        Text(tip.displayName)
                        Text(tip.displayPrice)
                    }
                    .frame(maxWidth: .infinity, alignment: .leading)
                }
                .stbxFont(.headline)
            }
            .multilineTextAlignment(.leading)
            .padding(.horizontal, 18)
            .padding(.vertical, 16)
            .frame(maxWidth: .infinity, minHeight: 60)
            .background(.pink.opacity(chosen ? 0.26 : 0), in: shape)
            .stbxGlassSurface(in: shape, interactive: true)
            .overlay(shape.stroke(.white.opacity(chosen ? 0.85 : 0), lineWidth: 1.5))
            .contentShape(shape)
        }
        .buttonStyle(.plain)
        .accessibilityLabel("\(tip.displayName), \(tip.displayPrice)")
        .accessibilityAddTraits(chosen ? .isSelected : [])
    }

    private func receipt(_ result: Outcome) -> some View {
        VStack(spacing: 14) {
            switch result {
            case .thanked:
                Text("Thank you!").stbxFont(.largeTitle)
                Text("Your tip helps keep STBX going. Enjoy the show.")
            case .pending:
                Text("Awaiting approval").stbxFont(.title)
                Text("The App Store is processing your tip. You can close this screen.")
            case .unverified:
                Text("Tip unverified").stbxFont(.title)
                Text("Check your App Store purchase history before trying again.")
            }
            Button("Done") { dismiss() }
                .stbxGlassButton()
                .padding(.top, 12)
        }
        .multilineTextAlignment(.center)
    }

    private func load() async {
        tips = nil
        do {
            let products = try await Product.products(for: Self.ids)
            guard !Task.isCancelled else { return }
            tips = products.filter { $0.type == .consumable }.sorted { $0.price < $1.price }
        } catch {
            if !Task.isCancelled { tips = [] }
        }
    }

    private func buy(_ tip: Product) async {
        defer { buying = false }
        do {
            switch try await purchase(tip) {
            case .success(.verified(let transaction)):
                await transaction.finish()
                outcome = .thanked
            case .success(.unverified):
                outcome = .unverified
            case .pending:
                outcome = .pending
            case .userCancelled:
                break
            @unknown default:
                outcome = .unverified
            }
        } catch {
            errorMessage = error.localizedDescription
        }
    }
}

private struct TicketArtwork: View {
    let level: Int
    let thanked: Bool
    @Environment(\.accessibilityReduceMotion) private var reduceMotion

    var body: some View {
        ZStack {
            ForEach(0..<2, id: \.self) { index in
                MovieTicket()
                    .hueRotation(.degrees(index == 0 ? -42 : 24))
                    .brightness(-0.16)
                    .rotationEffect(.degrees(Double(2 - index) * (9 + Double(level) * 3)))
                    .offset(x: CGFloat(2 - index) * 8)
            }
            MovieTicket()
                .rotationEffect(.degrees(-9 - Double(level) * 2))
                .offset(x: -8)
            ForEach(0..<6, id: \.self) { index in
                Image(systemName: "sparkle")
                    .font(.system(size: index.isMultiple(of: 3) ? 21 : 12))
                    .foregroundStyle(.yellow.mix(with: .white, by: 0.6))
                    .opacity(thanked || index <= level + 1 ? 1 : 0.25)
                    .offset(x: [119, -121, 103, -98, 130, -132][index],
                            y: [-46, 30, 62, -69, -18, -9][index])
            }
        }
        .frame(maxWidth: 196)
        .scaleEffect(thanked ? 1.09 : 1)
        .animation(reduceMotion ? nil : .spring(duration: 0.6), value: thanked)
        .accessibilityHidden(true)
    }
}

/// Draw at ticket scale so the Settings thumbnail uses the same perforations and foil.
private struct MovieTicket: View {
    var body: some View {
        Canvas { context, size in
            context.scaleBy(x: size.width / 200, y: size.height / 112)
            let bounds = CGRect(x: 0, y: 0, width: 200, height: 112)
            var ticket = Path(roundedRect: bounds, cornerRadius: 14)
            for y in [0, 112] {
                ticket.addEllipse(in: CGRect(x: 139, y: y - 7, width: 14, height: 14))
            }
            context.clip(to: Path(bounds))
            // Exclude the bites on both edges before painting the stock.
            context.clip(to: Path(roundedRect: bounds, cornerRadius: 14))
            context.clip(to: ticket, style: FillStyle(eoFill: true))
            let ink = Color(red: 0.39, green: 0.02, blue: 0.11)
            let foil = Color(red: 1, green: 0.91, blue: 0.75)
            context.fill(Path(bounds), with: .linearGradient(
                Gradient(colors: [.orange, .pink, ink, .pink]),
                startPoint: .zero, endPoint: CGPoint(x: 180, y: 160)))
            context.stroke(Path(roundedRect: bounds.insetBy(dx: 6, dy: 6), cornerRadius: 9),
                           with: .color(foil.opacity(0.75)), lineWidth: 1)
            var tear = Path()
            tear.move(to: CGPoint(x: 146, y: 8))
            tear.addLine(to: CGPoint(x: 146, y: 104))
            context.stroke(tear, with: .color(foil), style: StrokeStyle(lineWidth: 1.4, dash: [4, 4]))
            for i in 0..<21 {
                let bar = CGRect(x: 159, y: 20 + Double(i) * 3.5, width: 27, height: i.isMultiple(of: 3) ? 2.5 : 1)
                context.fill(Path(bar), with: .color(foil))
            }
            var heart = context.resolve(Image(systemName: "heart.fill"))
            heart.shading = .color(foil)
            var star = context.resolve(Image(systemName: "star.fill"))
            star.shading = .color(foil)
            context.draw(heart,
                         in: CGRect(x: 43, y: 29, width: 62, height: 55))
            for x in [23, 125] {
                context.draw(star,
                             in: CGRect(x: x - 6, y: 50, width: 12, height: 12))
            }
        }
        .aspectRatio(200.0 / 112, contentMode: .fit)
        .shadow(color: .black.opacity(0.28), radius: 8, y: 6)
        .accessibilityHidden(true)
    }
}
