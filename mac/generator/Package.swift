// swift-tools-version: 6.2
import PackageDescription

/// 서버의 OpenAPI에서 앱의 API 코드를 만드는 생성기의 버전을 고정해요.
let package = Package(
  name: "generator",
  dependencies: [
    .package(url: "https://github.com/apple/swift-openapi-generator", exact: "1.14.4")
  ],
)
