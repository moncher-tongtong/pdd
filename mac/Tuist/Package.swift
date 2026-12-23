// swift-tools-version: 6.2
import PackageDescription

let package = Package(
  name: "PDD",
  dependencies: [
    .package(url: "https://github.com/apple/swift-openapi-runtime", exact: "1.13.4"),
    .package(url: "https://github.com/apple/swift-openapi-urlsession", exact: "1.4.0"),
  ],
)
