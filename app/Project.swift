import ProjectDescription

let bundleId = "io.github.moncher-tongtong.pdd"
let destinations: Destinations = [.mac, .iPhone, .iPad]
let deployment: DeploymentTargets = .multiplatform(iOS: "26.0", macOS: "26.0")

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
  "CODE_SIGN_IDENTITY[sdk=macosx*]": "-",
]

/// 서버의 OpenAPI 문서 하나에서 `mise run api`가 만든 코드예요.
func api(_ name: String, bundleId: String, from folder: BuildableFolder) -> Target {
  .target(
    name: name,
    destinations: destinations,
    product: .staticFramework,
    bundleId: bundleId,
    deploymentTargets: deployment,
    buildableFolders: [folder],
    dependencies: [
      .external(name: "OpenAPIRuntime"),
      .external(name: "OpenAPIURLSession"),
    ],
    // 만든 코드라 경고를 고칠 수 없어요.
    settings: .settings(base: [
      "SWIFT_TREAT_WARNINGS_AS_ERRORS": "NO",
      "SWIFT_SUPPRESS_WARNINGS": "YES",
    ]),
  )
}

let project: Project = .init(
  name: "PDD",
  options: .options(
    developmentRegion: "ko",
    disableBundleAccessors: true,
    disableSynthesizedResourceAccessors: true,
  ),
  settings: .settings(base: settings),
  targets: [
    .target(
      name: "PDD",
      destinations: destinations,
      product: .app,
      bundleId: bundleId,
      deploymentTargets: deployment,
      // 모든 OS에 들어가는 것만 적어요. 한 OS에만 들어가는 것은 아래에 `INFOPLIST_KEY_…[sdk=…]`로 적어요.
      infoPlist: .dictionary([
        // 이 컴퓨터나 같은 네트워크의 Mac에 뜬 서버는 http로 불러요.
        "NSAppTransportSecurity": ["NSAllowsLocalNetworking": true],
        "NSLocalNetworkUsageDescription": "같은 네트워크에서 PDD를 열어 둔 Mac을 찾아서 연결해요.",
        "NSBonjourServices": ["_pdd._tcp"],
      ]),
      // `server`는 앱이 띄우는 서버예요. `mise run server`가 모아요.
      resources: [
        "App/AppIcon.icon",
        .folderReference(path: "../.build/server", inclusionCondition: .when([.macos])),
      ],
      buildableFolders: ["App/Sources"],
      dependencies: [.target(name: "PDDApi"), .target(name: "PDDServerApi")],
      settings: .settings(base: [
        // Tuist가 넣는 `AccentColor`를 비워서 사용자가 시스템 설정에서 고른 강조색을 써요.
        "ASSETCATALOG_COMPILER_GLOBAL_ACCENT_COLOR_NAME": "",
        "ASSETCATALOG_COMPILER_LAUNCHIMAGE_NAME": "",
        "GENERATE_INFOPLIST_FILE": "YES",
        // `mise run build`가 `node/package.json`의 버전을 넘겨요.
        "MARKETING_VERSION": "1.0",
        "CURRENT_PROJECT_VERSION": "1",
        "INFOPLIST_KEY_NSHumanReadableCopyright": "Copyright © 2026 박형석",
        "INFOPLIST_KEY_LSApplicationCategoryType": "public.app-category.developer-tools",
        "INFOPLIST_KEY_NSPrincipalClass[sdk=macosx*]": "NSApplication",
        "INFOPLIST_KEY_UIApplicationSceneManifest_Generation[sdk=iphone*]": "YES",
        // iPad에 붙인 트랙패드로 맵을 벌릴 수 있어요.
        "INFOPLIST_KEY_UIApplicationSupportsIndirectInputEvents[sdk=iphone*]": "YES",
        "INFOPLIST_KEY_UILaunchScreen_Generation[sdk=iphone*]": "YES",
        "INFOPLIST_KEY_UISupportedInterfaceOrientations[sdk=iphone*]": """
          UIInterfaceOrientationPortrait UIInterfaceOrientationPortraitUpsideDown \
          UIInterfaceOrientationLandscapeLeft UIInterfaceOrientationLandscapeRight
          """,
      ]),
    ),
    // 이름이 같은 타입이 양쪽에 있어서 모듈을 나누고, 파일마다 하나만 import해요.
    api("PDDApi", bundleId: "\(bundleId).api", from: "Api/Generated/Project"),
    api("PDDServerApi", bundleId: "\(bundleId).server-api", from: "Api/Generated/Server"),
    .target(
      name: "PDDTests",
      destinations: .macOS,
      product: .unitTests,
      bundleId: "\(bundleId).tests",
      deploymentTargets: .macOS("26.0"),
      buildableFolders: ["Tests/Sources"],
      dependencies: [.target(name: "PDD")],
    ),
  ],
  schemes: [
    .scheme(
      name: "PDD",
      buildAction: .buildAction(targets: ["PDD"]),
      // 테스트는 앱 안에서 돌아서, 아는 서버를 잊게 하지 않으면 이 Mac의 서버까지 띄워요.
      testAction: .targets(
        ["PDDTests"],
        arguments: .arguments(launchArguments: [.launchArgument(
          name: "-servers ()",
          isEnabled: true,
        )]),
      ),
      runAction: .runAction(executable: "PDD"),
    )
  ],
)
