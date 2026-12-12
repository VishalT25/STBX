import SwiftUI

struct SettingsView: View {
    @Bindable var appState: STBXAppState
    @Environment(\.dismiss) private var dismiss
    @State private var showAddPortal = false

    private var otherProfiles: [PortalProfile] {
        appState.profiles.filter { $0.id != appState.activeProfile?.id }
    }

    var body: some View {
        NavigationStack {
            Form {
                if let active = appState.activeProfile {
                    Section {
                        NavigationLink {
                            PortalEditorView(appState: appState, profile: active)
                        } label: {
                            PortalRow(appState: appState, profile: active, prominent: true)
                        }
                    }
                }

                Section {
                    ForEach(otherProfiles) { profile in
                        Button {
                            Task { await appState.switchProfile(profile) }
                        } label: {
                            PortalRow(appState: appState, profile: profile, prominent: false)
                        }
                        .buttonStyle(.plain)
                        .swipeActions {
                            Button("Delete", systemImage: "trash", role: .destructive) {
                                Task { await appState.deleteProfile(profile) }
                            }
                        }
                    }
                    Button {
                        showAddPortal = true
                    } label: {
                        Label("Add Portal", systemImage: "plus")
                    }
                } header: {
                    if !otherProfiles.isEmpty { Text("Other Portals") }
                } footer: {
                    if !otherProfiles.isEmpty { Text("Tap a portal to switch to it.") }
                }

                if TraktService.isConfigured {
                    TraktSection(appState: appState)
                }

                Section(styled: "Appearance") {
                    AccentSwatchRow(selection: $appState.themeStore.accentHex)

                    Picker("Background", selection: $appState.themeStore.canvasTone) {
                        ForEach(CanvasTone.allCases) { tone in
                            Text(tone.label).tag(tone)
                        }
                    }
                    .tint(appState.themeStore.accentColor)
                    .id(appState.themeStore.accentHex)

                    TypefaceRow(selection: $appState.themeStore.fontPairing)
                }

                Section {
                    Picker("Buffering", selection: $appState.themeStore.bufferMode) {
                        Text("Low Latency").tag(BufferMode.lowLatency)
                        Text("Balanced").tag(BufferMode.balanced)
                        Text("Smooth").tag(BufferMode.deepBuffer)
                    }
                    .tint(appState.themeStore.accentColor)
                    .id(appState.themeStore.accentHex)
                    Picker("Hide Controls", selection: $appState.themeStore.controlsTimeoutSeconds) {
                        Text("After 2 Seconds").tag(2.0)
                        Text("After 3.5 Seconds").tag(3.5)
                        Text("After 5 Seconds").tag(5.0)
                        Text("After 10 Seconds").tag(10.0)
                        Text("Never").tag(60.0)
                    }
                    .tint(appState.themeStore.accentColor)
                    .id(appState.themeStore.accentHex)
                    Toggle("Reconnect Expired Sessions", isOn: $appState.themeStore.autoRefreshExpiredSession)
                } header: {
                    Text("Playback").stbxFont(.footnote)
                } footer: {
                    Text(bufferFootnote).stbxFont(.footnote)
                }

                TipJarSection()

                Section {
                    LabeledContent("Version", value: Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "")
                    if let privacy = URL(string: "https://stbx.vercel.app/privacy.html") {
                        Link("Privacy Policy", destination: privacy)
                    }
                    if let support = URL(string: "https://stbx.vercel.app/support.html") {
                        Link("Support", destination: support)
                    }
                } header: {
                    Text("About").stbxFont(.footnote)
                } footer: {
                    Text("STBX is a media player only. It doesn't provide, host or sell any channels, films, series or subscriptions. What you watch comes from your provider, and you're responsible for having the right to access it. The developer isn't affiliated with any provider and accepts no liability for their content, to the extent the law allows. Demo films: © Blender Foundation, CC BY 3.0.").stbxFont(.footnote)
                }
            }
            .formStyle(.grouped)
            .navigationTitle("Settings")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Done") { dismiss() }
                }
            }
            .sheet(isPresented: $showAddPortal) {
                OnboardingFlowView(appState: appState, isFirstRun: false)
            }
        }
    }

    private var bufferFootnote: String {
        switch appState.themeStore.bufferMode {
        case .lowLatency: return "Low Latency keeps live games closest to broadcast. Use it on a fast, steady connection."
        case .balanced: return "Balanced suits most connections: quick channel changes with a little headroom."
        case .deepBuffer: return "Smooth buffers further ahead to ride out an unstable connection, at the cost of a delay."
        }
    }
}

// MARK: - Portal row

private struct PortalRow: View {
    let appState: STBXAppState
    let profile: PortalProfile
    let prominent: Bool

    private var host: String {
        if profile.isDemo { return "Built-in sample channels" }
        return URL(string: profile.portalURL)?.host() ?? profile.portalURL
    }

    var body: some View {
        HStack(spacing: 14) {
            Image(systemName: profile.isDemo ? "sparkles.tv.fill" : "tv.fill")
                .font(prominent ? .title3 : .body)
                .foregroundStyle(.white)
                .frame(width: prominent ? 52 : 36, height: prominent ? 52 : 36)
                .background(
                    appState.themeStore.accentColor.gradient,
                    in: RoundedRectangle(cornerRadius: prominent ? 14 : 10, style: .continuous)
                )
                .accessibilityHidden(true)

            VStack(alignment: .leading, spacing: 3) {
                Text(profile.name)
                    .stbxFont(prominent ? .title3 : .body, weight: .semibold)
                    .foregroundStyle(.primary)
                    .lineLimit(1)
                Text(host)
                    .stbxFont(.subheadline)
                    .foregroundStyle(.secondary)
                    .lineLimit(1)
            }
        }
        .padding(.vertical, prominent ? 6 : 0)
        .contentShape(Rectangle())
    }
}

// MARK: - Accent swatches

private struct AccentSwatchRow: View {
    @Binding var selection: String

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Accent")
            HStack(spacing: 0) {
                ForEach(AccentPreset.allCases) { preset in
                    let selected = preset.rawValue == selection
                    Button {
                        withAnimation(.snappy(duration: 0.25)) { selection = preset.rawValue }
                    } label: {
                        Circle()
                            .fill(preset.color.gradient)
                            .frame(width: 28, height: 28)
                            .padding(4)
                            .overlay {
                                Circle()
                                    .strokeBorder(preset.color, lineWidth: selected ? 2 : 0)
                            }
                            .frame(maxWidth: .infinity, minHeight: 44)
                            .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(preset.label)
                    .accessibilityAddTraits(selected ? .isSelected : [])
                }
            }
            .sensoryFeedback(.selection, trigger: selection)
        }
        .padding(.vertical, 4)
    }
}

// MARK: - Typeface tiles

private struct TypefaceRow: View {
    @Binding var selection: FontPairing
    @Environment(\.dynamicTypeSize) private var dynamicTypeSize

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text("Typeface")
            HStack(spacing: 8) {
                ForEach(FontPairing.allCases) { pairing in
                    let selected = pairing == selection
                    Button {
                        selection = pairing
                    } label: {
                        VStack(spacing: 6) {
                            Text("Aa")
                                .font(STBXTypography.font(.title, weight: .bold, pairing: pairing))
                                .frame(height: 40)
                            Text(pairing.label)
                                .font(STBXTypography.font(.caption, weight: .medium, pairing: pairing))
                                // Long names ("San Francisco") wrap; every tile keeps two lines.
                                .lineLimit(2, reservesSpace: true)
                                .multilineTextAlignment(.center)
                                .minimumScaleFactor(0.8)
                                .padding(.horizontal, 8)
                        }
                        .foregroundStyle(selected ? AnyShapeStyle(.tint) : AnyShapeStyle(.primary))
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 12)
                        .background(
                            Color.primary.opacity(selected ? 0.08 : 0.04),
                            in: RoundedRectangle(cornerRadius: 14, style: .continuous)
                        )
                        .overlay {
                            RoundedRectangle(cornerRadius: 14, style: .continuous)
                                .strokeBorder(.tint, lineWidth: selected ? 1.5 : 0)
                        }
                        .contentShape(Rectangle())
                    }
                    .buttonStyle(.plain)
                    .accessibilityLabel(pairing.detail)
                    .accessibilityAddTraits(selected ? .isSelected : [])
                }
            }
            .sensoryFeedback(.selection, trigger: selection)
        }
        .padding(.vertical, 4)
    }
}

// MARK: - Portal editor

struct PortalEditorView: View {
    @Bindable var appState: STBXAppState
    let profile: PortalProfile

    @Environment(\.dismiss) private var dismiss
    @State private var draft = PortalDraft()
    @State private var original = PortalDraft()
    @State private var diagnostic: ConnectionDiagnostic?
    @State private var isTesting = false
    @State private var isSaving = false
    @State private var confirmDelete = false
    @State private var confirmNewMAC = false
    @State private var loaded = false
    @Environment(\.stbxFontPairing) private var pairing

    private var hasChanges: Bool { loaded && draft != original }

    var body: some View {
        Form {
            if profile.isDemo {
                Section {
                    Text("The demo plays sample streams built into STBX. Add your own portal to watch your provider's channels.")
                        .foregroundStyle(.secondary)
                }
            } else {
                Section(styled: "Portal") {
                    TextField("Name", text: $draft.name)
                    TextField("Address", text: $draft.url, prompt: Text(verbatim: "http://portal.example.com/c/"))
                        .keyboardType(.URL)
                        .textContentType(.URL)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                }

                Section {
                    LabeledContent("MAC Address") {
                        TextField("00:1A:79:00:00:00", text: Binding(
                            get: { draft.mac },
                            set: { draft.mac = PortalDraft.formatMAC($0) }
                        ))
                        .stbxFont(.mono)
                        .multilineTextAlignment(.trailing)
                        .textInputAutocapitalization(.characters)
                        .autocorrectionDisabled()
                    }
                    LabeledContent("Serial Number") {
                        TextField("Serial Number", text: Binding(
                            get: { draft.serial },
                            set: { draft.serial = PortalDraft.formatSerial($0) }
                        ), prompt: Text("From MAC").font(STBXTypography.font(.body, pairing: pairing)))
                        .stbxFont(.mono)
                        .multilineTextAlignment(.trailing)
                        .textInputAutocapitalization(.characters)
                        .autocorrectionDisabled()
                    }
                    Picker("Model", selection: $draft.model) {
                        ForEach(PortalDraft.models, id: \.self) { Text($0).tag($0) }
                    }
                    Toggle("Send Device IDs", isOn: $draft.sendHardwareInfo.animation())
                    if draft.sendHardwareInfo {
                        monoField("Device ID", text: $draft.deviceId)
                        monoField("Device ID 2", text: $draft.deviceId2)
                        monoField("Signature", text: $draft.signature)
                    }
                    Toggle("Allow Invalid Certificate", isOn: $draft.trustsInvalidCertificate)
                    Button("Generate New MAC Address") { confirmNewMAC = true }
                } header: {
                    Text("Device").stbxFont(.footnote)
                } footer: {
                    Text("The serial number is always sent. Turn on Send Device IDs only if your provider also checks device IDs or a signature.").stbxFont(.footnote)
                }

                Section {
                    Button {
                        Task { await test() }
                    } label: {
                        HStack {
                            Text("Test Connection")
                            Spacer()
                            if isTesting { ProgressView() }
                        }
                    }
                    .disabled(isTesting || !draft.isURLValid || !draft.isMACValid)

                    if let diagnostic, !isTesting {
                        if diagnostic.success {
                            Label {
                                Text("Connected in \(diagnostic.latencyMs) ms, \(diagnostic.channelCount) categories")
                                    .monospacedDigit()
                            } icon: {
                                Image(systemName: "checkmark.circle.fill").foregroundStyle(.green)
                            }
                        } else {
                            Label {
                                Text(diagnostic.error ?? "The portal didn't respond.")
                            } icon: {
                                Image(systemName: "exclamationmark.triangle.fill").foregroundStyle(.orange)
                            }
                        }
                    }
                } footer: {
                    Text("Testing or saving signs out any other device using this MAC address.").stbxFont(.footnote)
                }
            }

            Section {
                Button("Clear Cache and Reconnect") {
                    Task { await appState.clearCacheAndReconnect() }
                }
                if appState.profiles.count > 1 {
                    Button("Delete Portal", role: .destructive) { confirmDelete = true }
                }
            }
        }
        .formStyle(.grouped)
        .navigationTitle(profile.name)
        .navigationBarTitleDisplayMode(.inline)
        .toolbar {
            if !profile.isDemo {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Save") { Task { await save() } }
                        .disabled(!hasChanges || isSaving || !draft.isURLValid || !draft.isMACValid)
                }
            }
        }
        .confirmationDialog("Delete \(profile.name)?", isPresented: $confirmDelete, titleVisibility: .visible) {
            Button("Delete Portal", role: .destructive) {
                Task {
                    await appState.deleteProfile(profile)
                    dismiss()
                }
            }
        } message: {
            Text("You can add it again later with its address and MAC address.")
        }
        .confirmationDialog("Generate a new MAC address?", isPresented: $confirmNewMAC, titleVisibility: .visible) {
            Button("Generate") { draft.mac = StalkerCrypto.generateRandomMac() }
        } message: {
            Text("Your provider will need the new address before this portal works again.")
        }
        .onAppear(perform: load)
    }

    private func monoField(_ title: String, text: Binding<String>) -> some View {
        LabeledContent(title) {
            TextField(title, text: text, prompt: Text("Optional").font(STBXTypography.font(.body, pairing: pairing)))
                .stbxFont(.mono)
                .multilineTextAlignment(.trailing)
                .textInputAutocapitalization(.characters)
                .autocorrectionDisabled()
        }
    }

    private func load() {
        guard !loaded else { return }
        let secret = KeychainStore.load(PortalSecretIdentity.self, for: profile.id)
        var d = PortalDraft()
        d.name = profile.name
        d.url = profile.portalURL
        d.mac = secret?.macAddress ?? DemoCatalog.defaultDemoMac
        d.model = profile.stbType
        d.sendHardwareInfo = profile.sendHWInfo
        d.trustsInvalidCertificate = profile.trustsInvalidCertificate
        d.serial = secret?.serialNumber ?? ""
        d.deviceId = secret?.deviceId ?? ""
        d.deviceId2 = secret?.deviceId2 ?? ""
        d.signature = secret?.signature ?? ""
        draft = d
        original = d
        loaded = true
    }

    func test() async {
        isTesting = true
        diagnostic = await StalkerClient.shared.testConnection(config: draft.requestConfig)
        isTesting = false
    }

    private func save() async {
        isSaving = true
        await appState.saveAndActivateProfile(
            existingProfile: profile,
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
        original = draft
        isSaving = false
    }
}

// MARK: - Session conflict

struct SessionConflictSheet: View {
    @Bindable var appState: STBXAppState
    @State private var isReconnecting: Bool = false

    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text("Signed in somewhere else")
                .stbxFont(.title2)
                .accessibilityAddTraits(.isHeader)

            Text("Your portal ended this session, usually because another device signed in with the same MAC address. Reconnecting here will sign that device out.")
                .stbxFont(.body)
                .foregroundStyle(.secondary)
                .fixedSize(horizontal: false, vertical: true)

            Spacer(minLength: 8)

            STBXGlassContainer(spacing: 12) {
                Button("Settings") {
                    appState.sessionConflictMessage = nil
                    appState.showSettings = true
                }
                .stbxFont(.headline)
                .stbxGlassButton(prominent: false)

                Button {
                    Task {
                        isReconnecting = true
                        await appState.clearCacheAndReconnect()
                        isReconnecting = false
                    }
                } label: {
                    Group {
                        if isReconnecting { ProgressView() } else { Text("Reconnect Here") }
                    }
                    .stbxFont(.headline)
                    .frame(maxWidth: .infinity)
                }
                .stbxGlassButton(prominent: true)
            }
        }
        .padding(24)
        .presentationDetents([.height(300)])
    }
}
