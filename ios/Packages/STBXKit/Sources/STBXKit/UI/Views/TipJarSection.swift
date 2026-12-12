import StoreKit
import SwiftUI

/// Optional tips through In-App Purchase. They unlock nothing. The section stays hidden until
/// the store returns the products, so a build without them shows no dead buttons.
struct TipJarSection: View {
    private static let ids = ["com.stbx.app.tip.small", "com.stbx.app.tip.medium", "com.stbx.app.tip.large"]

    @Environment(\.purchase) private var purchase
    @State private var tips: [Product] = []
    @State private var buying: Product.ID?
    @State private var message: String?

    var body: some View {
        Group {
            if !tips.isEmpty {
                Section {
                    ForEach(tips) { tip in
                        Button {
                            Task { await buy(tip) }
                        } label: {
                            LabeledContent(tip.displayName) {
                                if buying == tip.id { ProgressView() } else { Text(tip.displayPrice) }
                            }
                        }
                        .disabled(buying != nil)
                    }
                } header: {
                    Text("Support STBX").stbxFont(.footnote)
                } footer: {
                    Text(message ?? "STBX is free. A tip helps keep it going and unlocks nothing extra.")
                        .stbxFont(.footnote)
                }
            }
        }
        .task {
            let found = (try? await Product.products(for: Self.ids)) ?? []
            tips = found.sorted { $0.price < $1.price }
        }
    }

    private func buy(_ tip: Product) async {
        buying = tip.id
        defer { buying = nil }
        do {
            switch try await purchase(tip) {
            case .success(.verified(let transaction)):
                await transaction.finish()
                message = "Thank you for the tip!"
            case .success(.unverified):
                message = "The purchase couldn't be verified."
            case .pending:
                message = "Your tip is waiting for approval."
            case .userCancelled:
                break
            @unknown default:
                break
            }
        } catch {
            message = error.localizedDescription
        }
    }
}
