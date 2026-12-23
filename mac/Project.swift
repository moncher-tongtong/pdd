import ProjectDescription

let bundleId = "io.github.moncher-tongtong.pdd"
let deployment: DeploymentTargets = .macOS("26.0")

/// 앱 템플릿(`template/swift/Project.swift`)과 같은 엄격함으로 빌드해요.
let settings: SettingsDictionary = [
  "SWIFT_VERSION": "6.0",
  "SWIFT_STRICT_CONCURRENCY": "complete",
  "SWIFT_APPROACHABLE_CONCURRENCY": "NO",
  "SWIFT_DEFAULT_ACTOR_ISOLATION": "nonisolated",
  "SWIFT_UPCOMING_FEATURE_MEMBER_IMPORT_VISIBILITY": "YES",
  "SWIFT_UPCOMING_FEATURE_EXISTENTIAL_ANY": "YES",
  "SWIFT_UPCOMING_FEATURE_INTERNAL_IMPORTS_BY_DEFAULT": "YES",
  "SWIFT_TREAT_WARNINGS_AS_ERRORS": "YES",
  "OTHER_SWIFT_FLAGS": .array(["$(inherited)", "-warn-soft-deprecated"]),
  "ENABLE_USER_SCRIPT_SANDBOXING": "YES",
  // 앱에 든 Node가 Apple silicon용이에요.
  "ARCHS": "arm64",
  "ASSETCATALOG_COMPILER_APPICON_NAME": "AppIcon",
  "CODE_SIGN_IDENTITY": "-",
]

let project: Project = .init(
  name: "PDD",
  options: .options(disableBundleAccessors: true, disableSynthesizedResourceAccessors: true),
  settings: .settings(base: settings),
  targets: [
    .target(
      name: "PDD",
      destinations: .macOS,
      product: .app,
      bundleId: bundleId,
      deploymentTargets: deployment,
      infoPlist: .extendingDefault(with: [
        "CFBundleDevelopmentRegion": "ko",
        // `mise run build`가 `node/package.json`의 버전을 넘겨요.
        "CFBundleShortVersionString": "$(MARKETING_VERSION)",
        "NSHumanReadableCopyright": "Copyright © 2026 박형석",
        "LSApplicationCategoryType": "public.app-category.developer-tools",
        // 이 컴퓨터나 같은 네트워크의 Mac에 뜬 서버는 http로 불러요.
        "NSAppTransportSecurity": ["NSAllowsLocalNetworking": true],
        "NSLocalNetworkUsageDescription": "같은 네트워크의 Mac에 열어 둔 PDD 프로젝트를 찾아서 열어요.",
        "NSBonjourServices": ["_pdd._tcp"],
      ]),
      // `server`는 앱이 띄우는 서버예요. `mise run server`가 모아요.
      resources: ["App/AppIcon.icon", .folderReference(path: "../.build/server")],
      buildableFolders: ["App/Sources"],
      dependencies: [.target(name: "PDDApi")],
      // Tuist가 넣는 `AccentColor`를 비워서 사용자가 시스템 설정에서 고른 강조색을 써요.
      settings: .settings(base: ["ASSETCATALOG_COMPILER_GLOBAL_ACCENT_COLOR_NAME": ""]),
    ),
    .target(
      name: "PDDApi",
      destinations: .macOS,
      product: .staticFramework,
      bundleId: "\(bundleId).api",
      deploymentTargets: deployment,
      buildableFolders: ["Api/Generated"],
      dependencies: [
        .external(name: "OpenAPIRuntime"),
        .external(name: "OpenAPIURLSession"),
      ],
      // 만든 코드라 경고를 고칠 수 없어요.
      settings: .settings(base: [
        "SWIFT_TREAT_WARNINGS_AS_ERRORS": "NO",
        "SWIFT_SUPPRESS_WARNINGS": "YES",
      ]),
    ),
    .target(
      name: "PDDTests",
      destinations: .macOS,
      product: .unitTests,
      bundleId: "\(bundleId).tests",
      deploymentTargets: deployment,
      buildableFolders: ["Tests/Sources"],
      dependencies: [.target(name: "PDD")],
    ),
  ],
)
