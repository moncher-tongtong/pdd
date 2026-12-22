import ProjectDescription
import ProjectDescriptionHelpers

/// Approachable Concurrency와 기본 MainActor 격리는 액터 경계를 덜 검사하게 만들어서 켜지 않아요.
let baseSettings: SettingsDictionary = [
  "SWIFT_VERSION": "6.0",
  "SWIFT_STRICT_CONCURRENCY": "complete",
  "SWIFT_APPROACHABLE_CONCURRENCY": "NO",
  "SWIFT_DEFAULT_ACTOR_ISOLATION": "nonisolated",
  "SWIFT_UPCOMING_FEATURE_MEMBER_IMPORT_VISIBILITY": "YES",
  "SWIFT_UPCOMING_FEATURE_EXISTENTIAL_ANY": "YES",
  "SWIFT_UPCOMING_FEATURE_INTERNAL_IMPORTS_BY_DEFAULT": "YES",
  "SWIFT_STRICT_MEMORY_SAFETY": "YES",
  "SWIFT_TREAT_WARNINGS_AS_ERRORS": "YES",
  "SWIFT_WARNINGS_AS_ERRORS_GROUPS": .array(["ExplicitSendable", "PreconcurrencyImport"]),
  "OTHER_SWIFT_FLAGS": .array([
    "$(inherited)",
    "-enable-upcoming-feature",
    "ImmutableWeakCaptures",
    "-enable-actor-data-race-checks",
    "-warn-soft-deprecated",
    "-warn-implicit-overrides",
  ]),
  "MTL_TREAT_WARNINGS_AS_ERRORS": "YES",
  "ENABLE_USER_SCRIPT_SANDBOXING": "YES",
  "CODE_SIGN_STYLE": "Automatic",
  "DEVELOPMENT_TEAM": "",
  "MARKETING_VERSION": "1.0",
  "CURRENT_PROJECT_VERSION": "1",
]

let app: [Target] = [
  .target(
    name: "__NAME__",
    destinations: destinations,
    product: .app,
    bundleId: bundlePrefix,
    deploymentTargets: deployment,
    infoPlist: .extendingDefault(with: [
      "UILaunchScreen": [:],
      "CFBundleShortVersionString": "$(MARKETING_VERSION)",
      "CFBundleVersion": "$(CURRENT_PROJECT_VERSION)",
    ]),
    buildableFolders: ["App/Sources"],
    dependencies: [
      .target(name: "Core"),
      .target(name: "Hello"),
    ],
  ),
  .target(
    name: "__NAME__Tests",
    destinations: destinations,
    product: .unitTests,
    bundleId: "\(bundlePrefix).tests",
    deploymentTargets: deployment,
    buildableFolders: ["Tests/Sources"],
    dependencies: [.target(name: "__NAME__")],
  ),
  .target(
    name: "__NAME__UITests",
    destinations: destinations,
    product: .uiTests,
    bundleId: "\(bundlePrefix).uitests",
    deploymentTargets: deployment,
    buildableFolders: ["UITests/Sources"],
    dependencies: [.target(name: "__NAME__")],
  ),
]

let modules: [[Target]] = [
  app,
  .core,
  .feature("Hello", product: .welcome, testing: false),
]

let project: Project = .init(
  name: "__NAME__",
  options: .options(disableBundleAccessors: true, disableSynthesizedResourceAccessors: true),
  settings: .settings(base: baseSettings),
  targets: modules.flatMap(\.self),
)
