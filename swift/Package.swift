// swift-tools-version: 5.9

import PackageDescription

let package = Package(
    name: "AeroSquash",
    platforms: [.iOS(.v16), .macOS(.v13)],
    products: [
        .library(name: "AeroSquash", targets: ["AeroSquash"]),
        .executable(name: "RunKinematicDP", targets: ["RunKinematicDP"]),
        .executable(name: "RunKMLParser", targets: ["RunKMLParser"]),
    ],
    targets: [
        .target(name: "AeroSquash"),
        .executableTarget(name: "RunKinematicDP", dependencies: ["AeroSquash"], path: "Examples/RunKinematicDP"),
        .executableTarget(name: "RunKMLParser", dependencies: ["AeroSquash"], path: "Examples/RunKMLParser"),
        .testTarget(name: "AeroSquashTests", dependencies: ["AeroSquash"]),
    ]
)
