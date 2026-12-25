import ProjectDescription

/// `mise.toml`이 넘기는, 기능마다 있는 폴더예요. 여기서 직접 찾으면 새 기능이 빠져요. Tuist가 매니페스트의 결과를
/// 기억해 두고 `TUIST_`로 시작하는 환경 변수가 바뀔 때만 다시 읽기 때문이에요.
let folders: Set<String> = {
  let found = Environment.features.getString(default: "").split(separator: " ").map(String.init)
  guard !found.isEmpty else { fatalError("워크스페이스는 `mise run generate`로 만들어요.") }
  // 기능이 하나도 없으면 셸이 `*`를 펼치지 않고 그대로 넘겨요.
  return Set(found).subtracting(["Features/*/*"])
}()

let features = Set(folders.map { String($0.split(separator: "/")[1]) }).sorted()

/// Tuist가 기본으로 적는 `1.0` 대신 빌드 설정의 버전을 따라요.
let versions: [String: Plist.Value] = [
  "CFBundleShortVersionString": "$(MARKETING_VERSION)",
  "CFBundleVersion": "$(CURRENT_PROJECT_VERSION)",
]

extension [Target] {
  /// 기능이 함께 쓰는 것이에요. `Api`는 서버의 규격에서 `mise run api`가 만들어요.
  public static let shared: [Target] = [
    module("Core", in: "Core/Sources"),
    module("Api", in: "Api/Sources"),
    module("ApiTesting", in: "Api/Testing", dependencies: ["Api"]),
  ]

  /// 기능마다 `Interface`, `Sources`, `Testing`, `Tests` 가운데 있는 폴더를 타깃으로 만들어요. 다른 기능은 구현이 아니라
  /// `uses`에 적은 기능의 인터페이스에만 의존해요.
  public static let allFeatures: [Target] = features.flatMap { name in
    let used = uses[name] ?? []
    let interfaces = used.map { "\($0)Interface" }
    let own = has(name, "Interface") ? ["\(name)Interface"] : []
    return [
      feature(name, "Interface", dependencies: ["Core", "Api"] + interfaces),
      feature(name, "Sources", dependencies: ["Core", "Api"] + own + interfaces),
      feature(name, "Testing", dependencies: ["Core", "Api"] + own + interfaces),
      feature(
        name,
        "Tests",
        dependencies: [name, "Core", "Api", "ApiTesting"] + own + interfaces + fakes([name] + used),
      ),
    ].compactMap(\.self)
  }

  public static func app(_ name: String) -> [Target] {
    let parts = features.filter { has($0, "Sources") }
      + features.filter { has($0, "Interface") }.map { "\($0)Interface" }
    return [
      .target(
        name: name,
        destinations: destinations,
        product: .app,
        bundleId: bundlePrefix,
        deploymentTargets: deployment,
        infoPlist: .extendingDefault(with: infoPlist.merging(versions) { $1 }),
        buildableFolders: ["App/Sources"],
        entitlements: entitlements.isEmpty ? nil : .dictionary(entitlements),
        dependencies: (["Core", "Api"] + parts + extensions.map(\.name)).map { .target(name: $0) }
          + packageProducts.map { .package(product: $0) },
      ),
      module(
        "\(name)Tests",
        .unitTests,
        in: "Tests/Sources",
        dependencies: [name, "Core", "Api", "ApiTesting"] + parts + fakes(features),
      ),
      // ios {
      .target(
        name: "\(name)QA",
        destinations: destinations,
        product: .uiTests,
        bundleId: "\(bundlePrefix).qa",
        deploymentTargets: deployment,
        infoPlist: .default,
        sources: ["Tests/Sources/Card.swift"],
        buildableFolders: ["QA/Sources"],
        dependencies: [.target(name: name), .target(name: "Api")],
      ),
      // }
    ] + extensions.map(versioned)
  }

  /// 위젯의 버전이 앱과 다르면 App Store가 받지 않아요.
  private static func versioned(_ target: Target) -> Target {
    var target = target
    if case .extendingDefault(let own) = target.infoPlist {
      target.infoPlist = .extendingDefault(with: own.merging(versions) { $1 })
    }
    return target
  }

  private static func has(_ feature: String, _ folder: String) -> Bool {
    folders.contains("Features/\(feature)/\(folder)")
  }

  private static func fakes(_ features: [String]) -> [String] {
    features.filter { has($0, "Testing") }.map { "\($0)Testing" }
  }

  private static func feature(
    _ name: String,
    _ folder: String,
    dependencies: [String],
  ) -> Target? {
    guard has(name, folder) else { return nil }
    return module(
      folder == "Sources" ? name : "\(name)\(folder)",
      folder == "Tests" ? .unitTests : .framework,
      in: "Features/\(name)/\(folder)",
      dependencies: dependencies,
    )
  }

  /// 정적 프레임워크로 두면 모듈에 둔 이미지를 읽지 못해요. 맥의 위젯도 모듈에 기대지 못해요.
  private static func module(
    _ name: String,
    _ product: Product = .framework,
    in folder: String,
    dependencies: [String] = [],
  ) -> Target {
    .target(
      name: name,
      destinations: destinations,
      product: product,
      bundleId: "\(bundlePrefix).\(name.lowercased())",
      deploymentTargets: deployment,
      infoPlist: .default,
      buildableFolders: [.folder(.relativeToRoot(folder))],
      dependencies: dependencies.map { .target(name: $0) },
    )
  }
}
