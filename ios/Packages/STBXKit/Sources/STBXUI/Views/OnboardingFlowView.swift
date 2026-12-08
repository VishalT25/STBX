import STBXCore
import SwiftUI

/// Portal setup. Full-screen on first launch; a sheet when adding another portal later.
public struct OnboardingFlowView: View {
    @Bindable public var appState: STBXAppState
    public let isFirstRun: Bool

    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @Environment(\.horizontalSizeClass) private var sizeClass

    enum Step: Int, Comparable {
        case welcome, address, device, connect
        static func < (a: Step, b: Step) -> Bool { a.rawValue < b.rawValue }
    }

    @State private var step: Step
    @State private var movingForward = true
    @State private var draft = PortalDraft()
    @State private var showURLError = false
    @State private var diagnostic: ConnectionDiagnostic?
    @State private var isTesting = false
    @State private var isSaving = false
    @FocusState private var urlFocused: Bool

    public init(appState: STBXAppState, isFirstRun: Bool) {
        self.appState = appState
        self.isFirstRun = isFirstRun
        _step = State(initialValue: isFirstRun ? .welcome : .address)
    }

    private var firstStep: Step { isFirstRun ? .welcome : .address }

    public var body: some View {
        ZStack {
            OnboardingBackdrop(
                accent: appState.themeStore.accentColor,
                dimming: step == .welcome ? 0 : 1
            )

            VStack(spacing: 0) {
                topBar
                Group {
                    switch step {
                    case .welcome: welcome
                    case .address: address
                    case .device: device
                    case .connect: connect
                    }
                }
                .id(step)
                .transition(stepTransition)
                .frame(maxWidth: 560)
                .frame(maxWidth: .infinity)
            }
        }
        .tint(appState.themeStore.accentColor)
        .preferredColorScheme(.dark)
        .presentationSizing(.page)
        .interactiveDismissDisabled(isSaving)
    }

    // MARK: Navigation

    private var stepTransition: AnyTransition {
        if reduceMotion { return .opacity }
        let edgeIn: Edge = movingForward ? .trailing : .leading
        let edgeOut: Edge = movingForward ? .leading : .trailing
        return .asymmetric(
            insertion: .move(edge: edgeIn).combined(with: .opacity),
            removal: .move(edge: edgeOut).combined(with: .opacity)
        )
    }

    private func go(to next: Step) {
        movingForward = next > step
        withAnimation(.smooth(duration: 0.42)) { step = next }
    }

    private var topBar: some View {
        HStack {
            if step != firstStep {
                Button {
                    go(to: Step(rawValue: step.rawValue - 1) ?? firstStep)
                } label: {
                    Image(systemName: "chevron.backward")
                        .font(.body.weight(.semibold))
                        .frame(width: 44, height: 44)
                        .contentShape(Circle())
                }
                .stbxGlassButton()
                .buttonBorderShape(.circle)
                .accessibilityLabel("Back")
            }
            Spacer()
            if !isFirstRun {
                Button("Cancel") { dismiss() }
                    .stbxFont(.body)
                    .stbxGlassButton()
            }
        }
        .frame(height: 52)
        .padding(.horizontal, 20)
        .padding(.top, 8)
    }

    // MARK: Welcome

    private var welcome: some View {
        VStack(alignment: .leading, spacing: 0) {
            Spacer(minLength: 24)

            Text("STBX")
                .stbxFont(.hero)
                .foregroundStyle(.white)
                .accessibilityAddTraits(.isHeader)

            Text("Live channels, films and series from your Stalker or Ministra portal.")
                .stbxFont(.title3, weight: .regular)
                .foregroundStyle(.white.opacity(0.82))
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 10)
                .padding(.bottom, 36)

            GlassEffectStack {
                Button {
                    go(to: .address)
                } label: {
                    Text("Set Up Portal")
                        .stbxFont(.headline)
                        .frame(maxWidth: .infinity, minHeight: 34)
                }
                .stbxGlassButton(prominent: true)

                Button {
                    Task { await launchDemo() }
                } label: {
                    Text("Explore the Demo")
                        .stbxFont(.headline)
                        .foregroundStyle(.white)
                        .frame(maxWidth: .infinity, minHeight: 34)
                }
                .stbxGlassButton()
            }

            Text("STBX is a player. It doesn't include channels or a subscription.")
                .stbxFont(.footnote)
                .foregroundStyle(.white.opacity(0.6))
                .frame(maxWidth: .infinity)
                .multilineTextAlignment(.center)
                .padding(.top, 18)
                .padding(.bottom, 12)
        }
        .padding(.horizontal, 24)
    }

    // MARK: Address

    private var address: some View {
        StepScaffold(
            title: "Portal address",
            message: "The server URL from your provider. It usually ends in /c/."
        ) {
            VStack(alignment: .leading, spacing: 14) {
                TextField(
                    "Portal address",
                    text: $draft.url,
                    prompt: Text(verbatim: "http://portal.example.com/c/").foregroundStyle(.white.opacity(0.4))
                )
                .stbxFont(.title3, weight: .regular)
                .keyboardType(.URL)
                .textContentType(.URL)
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .submitLabel(.continue)
                .focused($urlFocused)
                .onSubmit(confirmAddress)
                .onChange(of: draft.url) { showURLError = false }
                .padding(.horizontal, 20)
                .frame(minHeight: 60)
                .stbxGlassSurface(in: RoundedRectangle(cornerRadius: 22, style: .continuous))

                if showURLError {
                    Text("That doesn't look like a web address. Check it against what your provider sent.")
                        .stbxFont(.footnote)
                        .foregroundStyle(.orange)
                        .transition(.opacity)
                } else if draft.url.isEmpty {
                    PasteButton(payloadType: String.self) { strings in
                        if let first = strings.first {
                            Task { @MainActor in draft.url = first.trimmingCharacters(in: .whitespacesAndNewlines) }
                        }
                    }
                    .buttonBorderShape(.capsule)
                    .labelStyle(.titleAndIcon)
                    .tint(.white.opacity(0.18))
                }
            }
        } actions: {
            Button(action: confirmAddress) {
                Text("Continue")
                    .stbxFont(.headline)
                    .frame(maxWidth: .infinity, minHeight: 34)
            }
            .stbxGlassButton(prominent: true)
            .disabled(draft.url.trimmingCharacters(in: .whitespaces).isEmpty)
        }
        .onAppear {
            if draft.url.isEmpty { urlFocused = true }
        }
    }

    private func confirmAddress() {
        guard draft.isURLValid else {
            withAnimation { showURLError = true }
            return
        }
        draft.url = draft.normalizedURL
        urlFocused = false
        go(to: .device)
    }

    // MARK: Device

    private var device: some View {
        StepScaffold(
            title: "Device identity",
            message: "Your provider authorizes a MAC address. Enter the one you registered, or send them this one."
        ) {
            VStack(alignment: .leading, spacing: 20) {
                DeviceLabelPlate(draft: $draft) {
                    draft.mac = StalkerCrypto.generateRandomMac()
                    if !draft.serial.isEmpty {
                        draft.serial = StalkerCrypto.generateSerialFromMac(draft.mac)
                    }
                }

                HardwareDetailsPanel(draft: $draft)
            }
        } actions: {
            // Stalker has no way to ask whether a MAC is in use without signing in, and signing
            // in is what ends the other session. So say so before it happens.
            Text("Connecting signs out any other device using this MAC address.")
                .stbxFont(.footnote)
                .foregroundStyle(.white.opacity(0.7))
                .multilineTextAlignment(.center)
                .frame(maxWidth: .infinity)

            Button {
                go(to: .connect)
            } label: {
                Text("Connect")
                    .stbxFont(.headline)
                    .frame(maxWidth: .infinity, minHeight: 34)
            }
            .stbxGlassButton(prominent: true)
            .disabled(!draft.isMACValid)
        }
    }

    // MARK: Connect

    private var connect: some View {
        StepScaffold(
            title: connectTitle,
            message: connectMessage
        ) {
            VStack(alignment: .leading, spacing: 16) {
                if isTesting {
                    ProgressView()
                        .controlSize(.large)
                        .tint(.white)
                        .frame(maxWidth: .infinity, minHeight: 120)
                } else if let diagnostic, diagnostic.success {
                    ConnectionSummary(diagnostic: diagnostic, draft: $draft)
                } else if diagnostic != nil {
                    AttemptSummary(draft: draft)
                }
            }
        } actions: {
            if let diagnostic, !isTesting {
                if diagnostic.success {
                    Button {
                        Task { await save() }
                    } label: {
                        Group {
                            if isSaving { ProgressView() } else { Text("Start Watching") }
                        }
                        .stbxFont(.headline)
                        .frame(maxWidth: .infinity, minHeight: 34)
                    }
                    .stbxGlassButton(prominent: true)
                    .disabled(isSaving)
                } else {
                    VStack(spacing: 12) {
                        Button {
                            Task { await runTest() }
                        } label: {
                            Text("Try Again")
                                .stbxFont(.headline)
                                .frame(maxWidth: .infinity, minHeight: 34)
                        }
                        .stbxGlassButton(prominent: true)

                        GlassEffectRow(spacing: 10) {
                            Button { go(to: .address) } label: {
                                Text("Edit Address").stbxFont(.subheadline, weight: .semibold)
                                    .frame(maxWidth: .infinity, minHeight: 30)
                            }
                            .stbxGlassButton()
                            Button { go(to: .device) } label: {
                                Text("Edit Device").stbxFont(.subheadline, weight: .semibold)
                                    .frame(maxWidth: .infinity, minHeight: 30)
                            }
                            .stbxGlassButton()
                        }

                        Button("Save Without Connecting") {
                            Task { await save() }
                        }
                        .stbxFont(.subheadline)
                        .foregroundStyle(.white.opacity(0.7))
                        .padding(.top, 4)
                    }
                }
            }
        }
        .task { await runTest() }
        .sensoryFeedback(trigger: diagnostic?.success) { _, new in
            guard let new else { return nil }
            return new ? .success : .error
        }
    }

    private var connectTitle: String {
        if isTesting || diagnostic == nil { return "Connecting" }
        return diagnostic?.success == true ? "You're connected" : "Couldn't connect"
    }

    private var connectMessage: String {
        if isTesting || diagnostic == nil { return "Talking to \(draft.host ?? "your portal")…" }
        if let diagnostic, !diagnostic.success {
            let reason = diagnostic.error ?? "The portal didn't respond."
            return "\(reason) Check the address and that your provider has this MAC address on file."
        }
        return "Your portal accepted this device."
    }

    // MARK: Actions

    private func runTest() async {
        isTesting = true
        diagnostic = nil
        let result = await StalkerClient.shared.testConnection(config: draft.requestConfig)
        withAnimation(.smooth) {
            diagnostic = result
            isTesting = false
        }
    }

    private func save() async {
        isSaving = true
        await appState.saveAndActivateProfile(
            name: draft.displayName,
            portalURL: draft.normalizedURL,
            macAddress: draft.mac,
            serialNumber: draft.serial.nilIfBlank,
            deviceId: draft.deviceId.nilIfBlank,
            deviceId2: draft.deviceId2.nilIfBlank,
            signature: draft.signature.nilIfBlank,
            stbType: draft.model,
            sendHWInfo: draft.sendHardwareInfo,
            trustsInvalidCertificate: draft.trustsInvalidCertificate,
            isDemo: false
        )
        isSaving = false
        dismiss()
    }

    private func launchDemo() async {
        await appState.saveAndActivateProfile(
            existingProfile: appState.profiles.first(where: \.isDemo),
            name: "STBX Demo",
            portalURL: DemoCatalog.defaultDemoPortalURL,
            macAddress: DemoCatalog.defaultDemoMac,
            isDemo: true
        )
        dismiss()
    }
}

// MARK: - Step scaffold

/// Title + message on top, step content, and an action area pinned above the keyboard.
private struct StepScaffold<Content: View, Actions: View>: View {
    let title: String
    let message: String
    @ViewBuilder var content: () -> Content
    @ViewBuilder var actions: () -> Actions

    var body: some View {
        VStack(spacing: 0) {
            ScrollView {
                VStack(alignment: .leading, spacing: 0) {
                    Text(title)
                        .stbxFont(.display)
                        .foregroundStyle(.white)
                        .accessibilityAddTraits(.isHeader)
                        .contentTransition(.opacity)
                    Text(message)
                        .stbxFont(.body)
                        .foregroundStyle(.white.opacity(0.75))
                        .fixedSize(horizontal: false, vertical: true)
                        .padding(.top, 10)
                        .padding(.bottom, 28)
                    content()
                }
                .padding(.horizontal, 24)
                .padding(.top, 20)
                .padding(.bottom, 24)
            }
            .scrollBounceBehavior(.basedOnSize)
            .scrollDismissesKeyboard(.interactively)

            GlassEffectStack {
                actions()
            }
            .padding(.horizontal, 24)
            .padding(.bottom, 12)
        }
    }
}

/// Vertical glass group sharing one sampling container.
private struct GlassEffectStack<Content: View>: View {
    @ViewBuilder var content: () -> Content

    var body: some View {
        if #available(iOS 26.0, *) {
            GlassEffectContainer(spacing: 12) {
                VStack(spacing: 12, content: content)
            }
        } else {
            VStack(spacing: 12, content: content)
        }
    }
}

// MARK: - Hardware details

private struct HardwareDetailsPanel: View {
    @Binding var draft: PortalDraft
    @Environment(\.stbxFontPairing) private var pairing

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            Toggle(isOn: $draft.sendHardwareInfo.animation(.smooth)) {
                VStack(alignment: .leading, spacing: 2) {
                    Text("Provider checks device IDs")
                        .stbxFont(.body)
                    Text("Device ID, Device ID 2 and signature")
                        .stbxFont(.footnote)
                        .foregroundStyle(.secondary)
                }
            }
            .padding(.vertical, 14)

            if draft.sendHardwareInfo {
                Divider()
                field("Device ID", text: $draft.deviceId)
                Divider()
                field("Device ID 2", text: $draft.deviceId2)
                Divider()
                field("Signature", text: $draft.signature)
            }

            if draft.normalizedURL.hasPrefix("https") {
                Divider()
                Toggle("Allow invalid certificate", isOn: $draft.trustsInvalidCertificate)
                    .stbxFont(.body)
                    .padding(.vertical, 14)
            }
        }
        .padding(.horizontal, 18)
        .stbxGlassSurface(in: RoundedRectangle(cornerRadius: 22, style: .continuous))
    }

    private func field(_ title: String, text: Binding<String>) -> some View {
        HStack(spacing: 12) {
            VStack(alignment: .leading, spacing: 4) {
                Text(title)
                    .stbxFont(.footnote)
                    .foregroundStyle(.secondary)
                TextField(title, text: text, prompt: Text("Optional").font(STBXTypography.font(.body, pairing: pairing)))
                    .stbxFont(.mono)
                    .textInputAutocapitalization(.characters)
                    .autocorrectionDisabled()
            }
        }
        .padding(.vertical, 12)
    }
}

// MARK: - Connection summary

private struct ConnectionSummary: View {
    let diagnostic: ConnectionDiagnostic
    @Binding var draft: PortalDraft

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            VStack(alignment: .leading, spacing: 4) {
                Text("Name")
                    .stbxFont(.footnote)
                    .foregroundStyle(.secondary)
                TextField(draft.host ?? "My Portal", text: $draft.name)
                    .stbxFont(.title3, weight: .semibold)
                    .submitLabel(.done)
            }
            .padding(.vertical, 14)

            Divider()
            row("Categories", value: "\(diagnostic.channelCount)")
            if let plan = diagnostic.tariffName?.nilIfBlank {
                Divider()
                row("Plan", value: plan)
            }
            if let expiry = diagnostic.expiryDate?.nilIfBlank {
                Divider()
                row("Expires", value: Self.formatExpiry(expiry))
            }
            Divider()
            row("Response", value: "\(diagnostic.latencyMs) ms")
        }
        .padding(.horizontal, 18)
        .stbxGlassSurface(in: RoundedRectangle(cornerRadius: 22, style: .continuous))
    }

    private func row(_ title: String, value: String) -> some View {
        HStack {
            Text(title)
                .stbxFont(.body)
                .foregroundStyle(.secondary)
            Spacer()
            Text(value)
                .stbxFont(.body, weight: .medium)
                .monospacedDigit()
        }
        .padding(.vertical, 13)
        .accessibilityElement(children: .combine)
    }

    static func formatExpiry(_ raw: String) -> String {
        let parser = DateFormatter()
        parser.locale = Locale(identifier: "en_US_POSIX")
        for format in ["yyyy-MM-dd HH:mm:ss", "yyyy-MM-dd", "MMMM d, yyyy, h:mm a"] {
            parser.dateFormat = format
            if let date = parser.date(from: raw) {
                return date.formatted(date: .abbreviated, time: .omitted)
            }
        }
        return raw
    }
}

/// What was sent, so a failed attempt can be checked against the provider's details.
private struct AttemptSummary: View {
    let draft: PortalDraft

    var body: some View {
        VStack(alignment: .leading, spacing: 0) {
            row("Address", draft.normalizedURL, mono: false)
            Divider()
            row("MAC address", draft.mac, mono: true)
            Divider()
            row("Serial number", draft.serial.nilIfBlank ?? "From MAC", mono: draft.serial.nilIfBlank != nil)
            Divider()
            row("Model", draft.model, mono: false)
        }
        .padding(.horizontal, 18)
        .stbxGlassSurface(in: RoundedRectangle(cornerRadius: 22, style: .continuous))
    }

    private func row(_ title: String, _ value: String, mono: Bool) -> some View {
        VStack(alignment: .leading, spacing: 3) {
            Text(title)
                .stbxFont(.footnote)
                .foregroundStyle(.secondary)
            Text(verbatim: value)
                .stbxFont(mono ? .mono : .body)
                .lineLimit(2)
                .textSelection(.enabled)
        }
        .frame(maxWidth: .infinity, alignment: .leading)
        .padding(.vertical, 12)
        .accessibilityElement(children: .combine)
    }
}

// MARK: - Backdrop

/// The light a television throws into a dark room: colour spilling down from above that
/// shifts when the picture cuts. Procedural, so setup needs no network and no video decode;
/// it only animates during a cut, and holds still under Reduce Motion.
private struct OnboardingBackdrop: View {
    let accent: Color
    let dimming: Double

    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var shot = 0

    /// Each cut shifts the same theme light: brighter, deeper, cooler.
    private var colors: [Color] {
        let lights = [accent, accent.mix(with: .black, by: 0.35), accent.mix(with: .white, by: 0.2)]
        let screen = (0..<3).map { lights[($0 + shot) % 3].mix(with: .black, by: 0.35) }
        let spill = screen[1].mix(with: .black, by: 0.55)
        return screen + [spill, screen[0].opacity(0.55), spill, .black, .black, .black]
    }

    var body: some View {
        ZStack {
            Color.black

            MeshGradient(
                width: 3, height: 3,
                points: [
                    [0, 0], [0.5, 0], [1, 0],
                    [0, 0.42], [0.5, 0.36], [1, 0.42],
                    [0, 1], [0.5, 1], [1, 1]
                ],
                colors: colors
            )

            LinearGradient(
                stops: [
                    .init(color: .clear, location: 0),
                    .init(color: .black.opacity(0.35), location: 0.5),
                    .init(color: .black.opacity(0.9), location: 1)
                ],
                startPoint: .top,
                endPoint: .bottom
            )

            Color.black.opacity(0.45 * dimming)
                .animation(.smooth(duration: 0.6), value: dimming)
        }
        .ignoresSafeArea()
        .accessibilityHidden(true)
        .task(id: reduceMotion) {
            guard !reduceMotion else { return }
            while !Task.isCancelled {
                try? await Task.sleep(for: .seconds(5))
                guard !Task.isCancelled else { return }
                withAnimation(.easeInOut(duration: 1.6)) { shot += 1 }
            }
        }
    }
}
