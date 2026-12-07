import STBXCore
import STBXPlayer
import STBXUI
import SwiftData
import SwiftUI

@main
struct STBXApp: App {
    var body: some Scene {
        WindowGroup {
            STBXRootView()
        }
        .modelContainer(for: [
            PortalProfile.self,
            FavoriteItem.self,
            HistoryItem.self,
            WatchProgress.self,
            EpisodeMark.self
        ])
    }
}
