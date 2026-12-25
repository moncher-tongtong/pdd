import ProjectDescription

public let bundlePrefix = "__BUNDLE__"
public let deployment: DeploymentTargets = __DEPLOYMENT__
public let destinations: Destinations = __DESTINATIONS__

/// Approachable Concurrency와 기본 MainActor 격리는 액터 경계를 덜 검사하게 만들어서 켜지 않아요.
public let settings: SettingsDictionary = [
  "SWIFT_VERSION": "6.0",
  "SWIFT_STRICT_CONCURRENCY": "complete",
  "SWIFT_APPROACHABLE_CONCURRENCY": "NO",
  "SWIFT_DEFAULT_ACTOR_ISOLATION": "nonisolated",
  "SWIFT_UPCOMING_FEATURE_MEMBER_IMPORT_VISIBILITY": "YES",
  "SWIFT_UPCOMING_FEATURE_EXISTENTIAL_ANY": "YES",
  "SWIFT_UPCOMING_FEATURE_INTERNAL_IMPORTS_BY_DEFAULT": "YES",
  "SWIFT_TREAT_WARNINGS_AS_ERRORS": "YES",
  "SWIFT_WARNINGS_AS_ERRORS_GROUPS": .array(["ExplicitSendable", "PreconcurrencyImport"]),
  "OTHER_SWIFT_FLAGS": .array([
    "$(inherited)",
    "-enable-upcoming-feature",
    "ImmutableWeakCaptures",
    "-enable-actor-data-race-checks",
    "-warn-implicit-overrides",
    // Apple의 헤더끼리 부르는 옛 이름까지 오류가 되면 `StoreKitTest`를 가져오지 못해요. Swift 코드의 옛 이름은 그대로 막아요.
    "-Xcc",
    "-Wno-deprecated-declarations",
  ]),
  "MTL_TREAT_WARNINGS_AS_ERRORS": "YES",
  "ENABLE_USER_SCRIPT_SANDBOXING": "YES",
  "CODE_SIGN_STYLE": "Automatic",
  "CODE_SIGN_IDENTITY[sdk=macosx*]": "-",
  "DEVELOPMENT_TEAM": "",
  // 개발할 때 `mise run serve`로 띄우는 서버예요. 배포할 때는 PDD가 올린 서버의 주소를 넘겨요.
  "SERVER_URL": "http://127.0.0.1:8787",
  // 배포할 때 PDD가 새 버전을 넘겨요.
  "MARKETING_VERSION": "1.0.0",
  "CURRENT_PROJECT_VERSION": "1",
]
