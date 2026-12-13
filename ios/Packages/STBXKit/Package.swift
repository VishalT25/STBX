// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "STBXKit",
    platforms: [
        .iOS(.v18)
    ],
    products: [
        .library(name: "STBXKit", targets: ["STBXKit"])
    ],
    targets: [
        .target(name: "CMiniMP3"),
        .target(name: "STBXKit", dependencies: ["CMiniMP3"], resources: [.process("UI/Resources")]),
        .testTarget(name: "STBXKitTests", dependencies: ["STBXKit"], resources: [.copy("Fixtures")])
    ]
)
