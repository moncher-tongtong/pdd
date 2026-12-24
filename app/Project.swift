import ProjectDescription

let bundleId = "io.github.moncher-tongtong.pdd"
let destinations: Destinations = [.mac, .iPhone, .iPad]
let deployment: DeploymentTargets = .multiplatform(iOS: "26.0", macOS: "26.0")

/// `node/package.json`의 버전이에요. 서버가 이것으로 오래된 앱을 알아봐서, Xcode에서 빌드해도 이 버전이 들어가요.
guard case .string(let version) = Environment.appVersion else {
  fatalError("앱의 버전을 몰라요. app 폴더에서 `mise run generate`로 만들어요.")
}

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
  // Apple silicon용으로만 내놔요.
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
      productName: "Nod",
      bundleId: bundleId,
      deploymentTargets: deployment,
      // 모든 OS에 들어가는 것만 적어요. 한 OS에만 들어가는 것은 아래에 `INFOPLIST_KEY_…[sdk=…]`로 적어요.
      infoPlist: .dictionary([
        // 개발하는 컴퓨터에 띄운 서버는 http로 불러요.
        "NSAppTransportSecurity": ["NSAllowsLocalNetworking": true],
        "PDDServerURL": "$(PDD_SERVER_URL)",
        // 하위 항목이 있어서 `INFOPLIST_KEY_…`로 적을 수 없어요. 맥은 읽지 않아요.
        "UILaunchScreen": ["UIColorName": "LaunchBackground"],
      ]),
      // `runner`는 이 Mac에서 AI의 일을 하는 러너예요. `mise run runner`가 모아요.
      resources: [
        "App/AppIcon.icon",
        "App/Assets.xcassets",
        .folderReference(path: "../.build/runner", inclusionCondition: .when([.macos])),
      ],
      buildableFolders: ["App/Sources"],
      dependencies: [.target(name: "PDDApi"), .target(name: "PDDServerApi")],
      settings: .settings(base: [
        // Tuist가 넣는 `AccentColor`를 비워서 사용자가 시스템 설정에서 고른 강조색을 써요.
        "ASSETCATALOG_COMPILER_GLOBAL_ACCENT_COLOR_NAME": "",
        "ASSETCATALOG_COMPILER_LAUNCHIMAGE_NAME": "",
        "GENERATE_INFOPLIST_FILE": "YES",
        // 앱의 이름은 Nod지만 코드에서는 PDD라고 불러요.
        "PRODUCT_MODULE_NAME": "PDD",
        "MARKETING_VERSION": .string(version),
        "CURRENT_PROJECT_VERSION": "1",
        // 내놓는 앱은 `mise run build`가 받은 주소로 빌드해요.
        "PDD_SERVER_URL": "http://127.0.0.1:3000",
        "INFOPLIST_KEY_NSHumanReadableCopyright": "Copyright © 2026 박형석",
        "INFOPLIST_KEY_LSApplicationCategoryType": "public.app-category.developer-tools",
        "INFOPLIST_KEY_NSPrincipalClass[sdk=macosx*]": "NSApplication",
        "INFOPLIST_KEY_UIApplicationSceneManifest_Generation[sdk=iphone*]": "YES",
        // iPad에 붙인 트랙패드로 맵을 벌릴 수 있어요.
        "INFOPLIST_KEY_UIApplicationSupportsIndirectInputEvents[sdk=iphone*]": "YES",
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
      // 테스트는 앱 안에서 돌아서, 아무도 없는 주소를 주지 않으면 이 Mac에 띄워 둔 서버에 붙어요.
      testAction: .targets(
        ["PDDTests"],
        arguments: .arguments(launchArguments: [.launchArgument(
          name: "-server http://127.0.0.1:9",
          isEnabled: true,
        )]),
      ),
      runAction: .runAction(executable: "PDD"),
    )
  ],
)
