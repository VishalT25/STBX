import SwiftUI

/// Portal setup. Full-screen on first launch; a sheet when adding another portal later.
struct OnboardingFlowView: View {
    @Bindable var appState: STBXAppState
    let isFirstRun: Bool

    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var attempt = 0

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

    init(appState: STBXAppState, isFirstRun: Bool) {
        self.appState = appState
        self.isFirstRun = isFirstRun
        _step = State(initialValue: isFirstRun ? .welcome : .address)
    }

    private var firstStep: Step { isFirstRun ? .welcome : .address }

    var body: some View {
        ZStack {
            OnboardingBackdrop(
                accent: appState.themeStore.accentColor,
                dimming: step == .welcome ? 0 : 1
            )

            VStack(spacing: 0) {
                if step != .welcome { topBar }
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
        .disabled(isSaving)
        .sensoryFeedback(.selection, trigger: step)
        .sensoryFeedback(.warning, trigger: showURLError) { _, visible in visible }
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
        urlFocused = false
        if next == .connect { diagnostic = nil }
        movingForward = next > step
        withAnimation(.smooth(duration: reduceMotion ? 0.16 : 0.38)) { step = next }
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
        .overlay {
            HStack(spacing: 8) {
                Image(systemName: step == .address ? "network" : step == .device ? "tv" : "antenna.radiowaves.left.and.right")
                    .contentTransition(.symbolEffect(.replace))
                Text("Step \(step.rawValue) of 3")
                    .stbxFont(.subheadline, weight: .semibold)
                    .monospacedDigit()
                    .contentTransition(.numericText())
            }
            .foregroundStyle(.white.opacity(0.88))
            .dynamicTypeSize(...DynamicTypeSize.large)
            .accessibilityElement(children: .combine)
        }
        .padding(.horizontal, 20)
        .padding(.top, 8)
    }

    // MARK: Welcome

    private var welcome: some View {
        GeometryReader { proxy in
            ScrollView {
                VStack(spacing: 0) {
                    Spacer(minLength: 12)
                    BroadcastScene(accent: appState.themeStore.accentColor)
                        .frame(maxWidth: min(450, max(190, proxy.size.height * 0.49)))
                    Spacer(minLength: 24)
                        .frame(maxHeight: 96)

                    Text("STBX")
                        .stbxFont(.hero)
                        .foregroundStyle(.white)
                        .accessibilityAddTraits(.isHeader)

                    Text("Watch live TV, movies and series with your Stalker or Ministra subscription.")
                        .stbxFont(.title3, weight: .regular)
                        .foregroundStyle(.white.opacity(0.82))
                        .fixedSize(horizontal: false, vertical: true)
                        .padding(.top, 10)
                        .padding(.bottom, 36)

                    GlassEffectStack {
                        Button {
                            go(to: .address)
                        } label: {
                            HStack {
                                Text("Set Up Portal")
                                Image(systemName: "arrow.forward")
                            }
                            .stbxFont(.headline)
                            .frame(maxWidth: .infinity, minHeight: 38)
                        }
                        .stbxGlassButton(prominent: true)

                        Button {
                            Task { await launchDemo() }
                        } label: {
                            Label("Explore the Demo", systemImage: "play.fill")
                                .stbxFont(.headline)
                                .foregroundStyle(.white)
                                .frame(maxWidth: .infinity, minHeight: 38)
                        }
                        .stbxGlassButton()
                    }

                    Text("STBX is only a player and provides no content. You're responsible for having the right to watch what your provider serves.")
                        .stbxFont(.footnote)
                        .foregroundStyle(.white.opacity(0.7))
                        .frame(maxWidth: .infinity)
                        .multilineTextAlignment(.center)
                        .padding(.top, 18)
                        .padding(.bottom, 12)
                    if proxy.size.height > 900 { Spacer(minLength: 0) }
                }
                .padding(.horizontal, 24)
                .multilineTextAlignment(.center)
                .frame(minHeight: proxy.size.height)
            }
            .scrollBounceBehavior(.basedOnSize)
        }
    }

    // MARK: Address

    private var address: some View {
        StepScaffold(
            title: "Portal address",
            message: "Paste the URL from your IPTV provider. It usually ends in /c/."
        ) {
            VStack(alignment: .leading, spacing: 14) {
                TextField(
                    "Portal address",
                    text: $draft.url,
                    prompt: Text(verbatim: "http://portal.example.com/c/").foregroundStyle(.white.opacity(0.65))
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
                .padding(.trailing, draft.url.isEmpty ? 0 : 36)
                .overlay(alignment: .trailing) {
                    if !draft.url.isEmpty {
                        Button {
                            draft.url = ""
                            urlFocused = true
                        } label: {
                            Image(systemName: "xmark.circle.fill")
                                .foregroundStyle(.secondary)
                                .frame(width: 44, height: 44)
                                .contentShape(Rectangle())
                        }
                        .accessibilityLabel("Clear portal address")
                    }
                }
                .padding(.leading, 18)
                .padding(.trailing, 8)
                .frame(minHeight: 60)
                .stbxGlassSurface(in: RoundedRectangle(cornerRadius: 22, style: .continuous))
                .overlay {
                    RoundedRectangle(cornerRadius: 22)
                        .stroke(showURLError ? Color.orange : .white.opacity(urlFocused ? 0.5 : 0), lineWidth: 1)
                        .allowsHitTesting(false)
                }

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
            message: "Enter the MAC address registered with your provider. For a new device, send them the address below."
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
                if isTesting || diagnostic == nil {
                    HStack(spacing: 18) {
                        Image(systemName: "tv")
                        ProgressView().tint(.white)
                        Image(systemName: "server.rack")
                    }
                    .font(.title2)
                    .padding(22)
                    .stbxGlassSurface(in: Capsule())
                    .frame(maxWidth: .infinity, minHeight: 120)
                    .accessibilityElement(children: .ignore)
                    .accessibilityLabel("Checking portal connection")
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
                            attempt += 1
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
        .task(id: attempt) { await runTest() }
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
        return "Your portal accepted this device. Give it a name or keep the suggested one."
    }

    // MARK: Actions

    private func runTest() async {
        isTesting = true
        diagnostic = nil
        let result = await StalkerClient.shared.testConnection(config: draft.requestConfig)
        guard !Task.isCancelled else { return }
        withAnimation(.smooth) {
            diagnostic = result
            isTesting = false
        }
    }

    private func save() async {
        guard !isSaving else { return }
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
        guard !isSaving else { return }
        isSaving = true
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
                    Text("Send device IDs")
                        .stbxFont(.body)
                    Text("Only if your provider requires hardware details.")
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
                Label("Portal name", systemImage: "pencil")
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

// MARK: - First light

/// A miniature TV and receiver. The picture opens from a scan line once on launch.
private struct BroadcastScene: View {
    let accent: Color
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var tuned = false

    var body: some View {
        Color.clear.aspectRatio(1.45, contentMode: .fit)
            .overlay {
                GeometryReader { proxy in
                    let w = proxy.size.width
                    let bezel = RoundedRectangle(cornerRadius: w * 0.075, style: .continuous)
                    VStack(spacing: w * 0.036) {
                        ZStack {
                            Color.black
                            landscape
                                .mask(Rectangle().scaleEffect(y: tuned || reduceMotion ? 1 : 0.015))
                        }
                        .clipShape(RoundedRectangle(cornerRadius: w * 0.055, style: .continuous))
                        .padding(w * 0.022)
                        .frame(width: w, height: w * 0.57)
                        .stbxClearGlassSurface(in: bezel, interactive: false)
                        .overlay(bezel.stroke(.white.opacity(0.34), lineWidth: 0.8))

                        HStack(spacing: 3) {
                            Circle().fill(tuned || reduceMotion ? .white : accent)
                                .frame(width: w * 0.015)
                            Spacer()
                            ForEach(0..<9, id: \.self) { _ in
                                Capsule().fill(.black.opacity(0.5)).frame(width: 2, height: w * 0.028)
                            }
                        }
                        .padding(.horizontal, w * 0.04)
                        .frame(width: w * 0.47, height: w * 0.082)
                        .stbxGlassSurface(in: RoundedRectangle(cornerRadius: w * 0.03))
                    }
                    .shadow(color: .black.opacity(0.38), radius: 16, y: 14)
                }
            }
            .accessibilityHidden(true)
            .onAppear {
                withAnimation(reduceMotion ? nil : .smooth(duration: 0.85)) { tuned = true }
            }
    }

    private var landscape: some View {
        Canvas { context, size in
            let w = size.width
            let h = size.height
            let sky = Gradient(colors: [
                Color(red: 0.12, green: 0.08, blue: 0.29), accent,
                Color(red: 1, green: 0.65, blue: 0.38), .pink
            ])
            context.fill(Path(CGRect(origin: .zero, size: size)),
                         with: .linearGradient(sky, startPoint: .zero, endPoint: CGPoint(x: 0, y: h)))
            let sun = CGPoint(x: w * 0.64, y: h * 0.52)
            context.fill(Path(ellipseIn: CGRect(x: sun.x - h * 0.2, y: sun.y - h * 0.2,
                                               width: h * 0.4, height: h * 0.4)),
                         with: .color(Color(red: 1, green: 0.94, blue: 0.75)))
            // Layered silhouettes with finer ridges along each slope.
            let ridges: [[Double]] = [
                [0.42,0.51,0.38,0.49,0.59,0.54,0.63,0.57,0.48,0.39,0.45],
                [0.49,0.42,0.56,0.62,0.58,0.67,0.7,0.65,0.56,0.51,0.37],
                [0.54,0.61,0.66,0.72,0.68,0.73,0.78,0.74,0.67,0.62,0.59],
                [0.62,0.7,0.76,0.79,0.85,0.87,0.83,0.8,0.75,0.73,0.68],
                [0.71,0.78,0.84,0.89,0.92,0.96,0.93,0.88,0.84,0.78,0.76]
            ]
            let ink = Color(red: 0.045, green: 0.03, blue: 0.11)
            for (layer, points) in ridges.enumerated() {
                var path = Path()
                path.move(to: CGPoint(x: 0, y: h))
                for sample in 0...400 {
                    let x = Double(sample) / 40
                    let i = min(Int(x), 9)
                    let t = x - Double(i)
                    let phase = x + Double(layer)
                    let detail = sin(phase * 14) * 0.009 + sin(phase * 57) * 0.005
                    let y = points[i] * (1 - t) + points[i + 1] * t + detail
                    path.addLine(to: CGPoint(x: x * w / 10, y: y * h))
                }
                path.addLine(to: CGPoint(x: w, y: h))
                path.closeSubpath()
                context.fill(path, with: .color(accent.mix(with: ink, by: 0.2 + Double(layer) * 0.2)))
            }
        }
    }
}
