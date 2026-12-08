import CoreImage
import CoreImage.CIFilterBuiltins
import STBXCore
import SwiftUI
import UIKit

// MARK: - Portal draft

/// Editable portal settings shared by setup and Settings.
struct PortalDraft: Equatable {
    var name: String = ""
    var url: String = ""
    var mac: String = StalkerCrypto.generateRandomMac()
    var model: String = "MAG250"
    var sendHardwareInfo: Bool = false
    var trustsInvalidCertificate: Bool = false
    var serial: String = ""
    var deviceId: String = ""
    var deviceId2: String = ""
    var signature: String = ""

    static let models = ["MAG250", "MAG254", "MAG322", "MAG420", "MAG520"]

    /// Adds a scheme when it was left off and trims whitespace.
    var normalizedURL: String {
        let trimmed = url.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !trimmed.isEmpty else { return "" }
        if trimmed.range(of: "^[a-zA-Z][a-zA-Z0-9+.-]*://", options: .regularExpression) != nil {
            return trimmed
        }
        return "http://" + trimmed
    }

    var host: String? {
        URL(string: normalizedURL)?.host()
    }

    var isURLValid: Bool {
        guard let host, !host.isEmpty else { return false }
        return host.contains(".") || host == "localhost" || host.allSatisfy { $0.isNumber || $0 == "." }
    }

    var isMACValid: Bool {
        mac.range(of: "^([0-9A-F]{2}:){5}[0-9A-F]{2}$", options: .regularExpression) != nil
    }

    var displayName: String {
        let trimmed = name.trimmingCharacters(in: .whitespacesAndNewlines)
        return trimmed.isEmpty ? (host ?? "My Portal") : trimmed
    }

    var requestConfig: PortalRequestConfig {
        PortalRequestConfig(
            portalURL: normalizedURL,
            macAddress: mac,
            serialNumber: serial.nilIfBlank,
            deviceId: deviceId.nilIfBlank,
            deviceId2: deviceId2.nilIfBlank,
            signature: signature.nilIfBlank,
            stbType: model,
            sendHWInfo: sendHardwareInfo,
            allowInsecureTLS: trustsInvalidCertificate
        )
    }

    /// Serials are uppercase alphanumerics; spaces and separators pasted from emails are dropped.
    static func formatSerial(_ raw: String) -> String {
        String(raw.uppercased().filter { $0.isLetter || $0.isNumber }.prefix(32))
    }

    /// Formats free typing into `00:1A:79:XX:XX:XX` as the user goes.
    static func formatMAC(_ raw: String) -> String {
        let hex = raw.uppercased().filter { $0.isHexDigit }.prefix(12)
        var out = ""
        for (i, ch) in hex.enumerated() {
            if i > 0 && i % 2 == 0 { out.append(":") }
            out.append(ch)
        }
        return out
    }
}

extension String {
    var nilIfBlank: String? {
        let t = trimmingCharacters(in: .whitespacesAndNewlines)
        return t.isEmpty ? nil : t
    }
}

// MARK: - Device label plate

/// The rear label of a set-top box, the thing a provider actually asks about.
/// The barcode encodes the real MAC (Code 128), the same as a printed label.
struct DeviceLabelPlate: View {
    @Binding var draft: PortalDraft
    var isEditable: Bool = true
    var onRegenerate: () -> Void

    @State private var copied = false
    @FocusState private var macFocused: Bool
    @Environment(\.stbxFontPairing) private var pairing

    var body: some View {
        VStack(alignment: .leading, spacing: 18) {
            HStack(alignment: .firstTextBaseline) {
                Menu {
                    Picker("Model", selection: $draft.model) {
                        ForEach(PortalDraft.models, id: \.self) { Text($0).tag($0) }
                    }
                } label: {
                    HStack(spacing: 4) {
                        Text(draft.model)
                            .stbxFont(.headline)
                        Image(systemName: "chevron.up.chevron.down")
                            .font(.caption2.weight(.semibold))
                            .foregroundStyle(.secondary)
                    }
                    .contentShape(Rectangle())
                }
                .foregroundStyle(.primary)
                .tint(.primary)
                .accessibilityLabel("Device model, \(draft.model)")

                Spacer()

                Text("Set-top box")
                    .stbxFont(.footnote)
                    .foregroundStyle(.secondary)
            }

            VStack(alignment: .leading, spacing: 6) {
                Text("MAC address")
                    .stbxFont(.footnote)
                    .foregroundStyle(.secondary)
                TextField("00:1A:79:00:00:00", text: Binding(
                    get: { draft.mac },
                    set: { draft.mac = PortalDraft.formatMAC($0) }
                ))
                .stbxFont(.monoTitle)
                .textInputAutocapitalization(.characters)
                .autocorrectionDisabled()
                .keyboardType(.asciiCapable)
                .focused($macFocused)
                .disabled(!isEditable)
                .minimumScaleFactor(0.7)
                .accessibilityLabel("MAC address")

                if !draft.mac.isEmpty && !draft.isMACValid && !macFocused {
                    Text("A MAC address has 12 characters, like 00:1A:79:12:34:56.")
                        .stbxFont(.footnote)
                        .foregroundStyle(.orange)
                }
            }

            HStack(alignment: .lastTextBaseline, spacing: 12) {
                VStack(alignment: .leading, spacing: 6) {
                    Text("Serial number")
                        .stbxFont(.footnote)
                        .foregroundStyle(.secondary)
                    TextField(
                        "Serial number",
                        text: Binding(
                            get: { draft.serial },
                            set: { draft.serial = PortalDraft.formatSerial($0) }
                        ),
                        prompt: Text("From MAC if left blank").font(STBXTypography.font(.body, pairing: pairing))
                    )
                    .stbxFont(.mono)
                    .textInputAutocapitalization(.characters)
                    .autocorrectionDisabled()
                    .keyboardType(.asciiCapable)
                    .disabled(!isEditable)
                    .accessibilityLabel("Serial number")
                }
                if isEditable && draft.serial.isEmpty {
                    Button("From MAC") {
                        draft.serial = StalkerCrypto.generateSerialFromMac(draft.mac)
                    }
                    .stbxFont(.subheadline, weight: .semibold)
                    .disabled(!draft.isMACValid)
                }
            }

            BarcodeStrip(value: draft.mac)
                .frame(height: 34)
                .accessibilityHidden(true)

            GlassEffectRow(spacing: 10) {
                Button {
                    UIPasteboard.general.string = draft.mac
                    copied = true
                    Task {
                        try? await Task.sleep(for: .seconds(1.6))
                        copied = false
                    }
                } label: {
                    Label(copied ? "Copied" : "Copy", systemImage: copied ? "checkmark" : "doc.on.doc")
                        .stbxFont(.subheadline, weight: .semibold)
                        .contentTransition(.symbolEffect(.replace))
                        .frame(maxWidth: .infinity)
                }
                .stbxGlassButton()
                .sensoryFeedback(.success, trigger: copied) { _, new in new }

                ShareLink(item: draft.mac, preview: SharePreview("STBX device MAC address")) {
                    Label("Send", systemImage: "square.and.arrow.up")
                        .stbxFont(.subheadline, weight: .semibold)
                        .frame(maxWidth: .infinity)
                }
                .stbxGlassButton()

                if isEditable {
                    Button(action: onRegenerate) {
                        Label("New", systemImage: "arrow.triangle.2.circlepath")
                            .stbxFont(.subheadline, weight: .semibold)
                            .frame(maxWidth: .infinity)
                    }
                    .stbxGlassButton()
                    .accessibilityLabel("Generate a new MAC address")
                }
            }
        }
        .padding(20)
        .stbxGlassSurface(in: RoundedRectangle(cornerRadius: 28, style: .continuous))
    }
}

/// Horizontal glass button group; one container so siblings sample correctly.
struct GlassEffectRow<Content: View>: View {
    var spacing: CGFloat = 10
    @ViewBuilder var content: () -> Content

    var body: some View {
        STBXGlassContainer(spacing: spacing, content: content)
    }
}

struct BarcodeStrip: View {
    let value: String
    @State private var image: UIImage?

    var body: some View {
        GeometryReader { geo in
            if let image {
                Image(uiImage: image)
                    .renderingMode(.template)
                    .interpolation(.none)
                    .resizable()
                    .frame(width: geo.size.width, height: geo.size.height)
                    .foregroundStyle(.primary.opacity(0.55))
            }
        }
        .task(id: value) {
            image = Self.render(value)
        }
    }

    private static let context = CIContext()

    private static func render(_ value: String) -> UIImage? {
        let filter = CIFilter.code128BarcodeGenerator()
        filter.message = Data(value.utf8)
        filter.quietSpace = 0
        filter.barcodeHeight = 1
        guard let bars = filter.outputImage else { return nil }
        // Black bars on white → opaque bars on transparent, so they take the foreground tint.
        let invert = CIFilter.colorInvert()
        invert.inputImage = bars
        let mask = CIFilter.maskToAlpha()
        mask.inputImage = invert.outputImage
        guard let output = mask.outputImage,
              let cg = context.createCGImage(output, from: output.extent) else { return nil }
        return UIImage(cgImage: cg)
    }
}
