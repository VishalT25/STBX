// swift-tools-version: 6.0
import PackageDescription

let package = Package(
    name: "STBXKit",
    platforms: [
        .iOS(.v18)
    ],
    products: [
        .library(name: "STBXCore", targets: ["STBXCore"]),
        .library(name: "STBXPlayer", targets: ["STBXPlayer"]),
        .library(name: "STBXUI", targets: ["STBXUI"])
    ],
    targets: [
        .target(name: "CMiniMP3"),
        .target(
            name: "STBXCore",
            dependencies: ["CMiniMP3"]
        ),
        .target(
            name: "STBXPlayer",
            dependencies: ["STBXCore"]
        ),
        .target(
            name: "STBXUI",
            dependencies: ["STBXCore", "STBXPlayer"],
            resources: [.process("Resources")]
        ),
        .testTarget(
            name: "STBXCoreTests",
            dependencies: ["STBXCore"],
            resources: [.copy("Fixtures")]
        )
    ]
)
