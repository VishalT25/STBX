import ImageIO
import SwiftUI
import UIKit

/// Remote artwork, decoded once at display size and kept in memory. `AsyncImage` re-decodes
/// the full-size file every time a cell scrolls back into view.
struct Artwork: View {
    let url: String?
    var contentMode: ContentMode = .fill
    @State private var image: UIImage?

    var body: some View {
        // The overlay never changes the space the view is given, whatever the image's shape.
        Color.clear
            .overlay {
                if let image {
                    Image(uiImage: image)
                        .resizable()
                        .aspectRatio(contentMode: contentMode)
                }
            }
            .clipped()
            .allowsHitTesting(false)
            .accessibilityHidden(true)
            .task(id: url) { image = await ArtworkStore.shared.image(for: url) }
    }
}

private actor ArtworkStore {
    static let shared = ArtworkStore()
    private let cache = NSCache<NSString, UIImage>()

    init() { cache.totalCostLimit = 48 << 20 }

    func image(for string: String?) async -> UIImage? {
        guard let string, let url = URL(string: string) else { return nil }
        if let hit = cache.object(forKey: string as NSString) { return hit }
        // URLSession.shared caches the bytes on disk (see `STBXAppState.init`).
        guard let (data, _) = try? await URLSession.shared.data(from: url),
              let source = CGImageSourceCreateWithData(data as CFData, nil),
              let thumbnail = CGImageSourceCreateThumbnailAtIndex(source, 0, [
                  kCGImageSourceCreateThumbnailFromImageAlways: true,
                  kCGImageSourceCreateThumbnailWithTransform: true,
                  kCGImageSourceShouldCacheImmediately: true,
                  kCGImageSourceThumbnailMaxPixelSize: 600
              ] as CFDictionary) else { return nil }
        let image = UIImage(cgImage: thumbnail)
        cache.setObject(image, forKey: string as NSString, cost: thumbnail.bytesPerRow * thumbnail.height)
        return image
    }
}
