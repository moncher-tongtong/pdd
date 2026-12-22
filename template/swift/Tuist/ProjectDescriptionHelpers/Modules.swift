import ProjectDescription

public let bundlePrefix = "__BUNDLE__"
public let deployment: DeploymentTargets = .iOS("18.2")
public let destinations: Destinations = [.iPhone, .iPad]

extension [Target] {
  public static let core: [Target] = [
    module("Core", .staticFramework, in: "Core/Sources", bundleId: "\(bundlePrefix).core"),
  ]

  /// 기능 하나를 TMA에서 예제 앱을 뺀 타깃 네 개로 만들어요. 다른 기능은 `uses`에 적고 그 기능의
  /// 구현이 아니라 인터페이스에만 의존해요. 가짜 구현이 없는 기능은 `testing`을 꺼요.
  public static func feature(
    _ name: String,
    product: FeatureProduct,
    uses: [String] = [],
    testing: Bool = true,
  ) -> [Target] {
    let root = "Features/\(name)"
    let bundleId = [bundlePrefix, product.line.rawValue, product.rawValue, name.lowercased()]
      .joined(separator: ".")
    let usedInterfaces = uses.map { "\($0)Interface" }
    let fakes = (testing ? [name] : []) + uses
    let testingTarget = module(
      "\(name)Testing",
      .staticFramework,
      in: "\(root)/Testing",
      bundleId: "\(bundleId).testing",
      dependencies: ["\(name)Interface"],
    )
    return [
      module(
        "\(name)Interface",
        .staticFramework,
        in: "\(root)/Interface",
        bundleId: "\(bundleId).interface",
        dependencies: usedInterfaces,
      ),
      module(
        name,
        .staticFramework,
        in: "\(root)/Sources",
        bundleId: bundleId,
        dependencies: ["\(name)Interface", "Core"] + usedInterfaces,
      ),
      module(
        "\(name)Tests",
        .unitTests,
        in: "\(root)/Tests",
        bundleId: "\(bundleId).tests",
        dependencies: [name, "\(name)Interface", "Core"] + usedInterfaces
          + fakes.map { "\($0)Testing" },
      ),
    ] + (testing ? [testingTarget] : [])
  }

  private static func module(
    _ name: String,
    _ product: Product,
    in folder: String,
    bundleId: String,
    dependencies: [String] = [],
  ) -> Target {
    .target(
      name: name,
      destinations: destinations,
      product: product,
      bundleId: bundleId,
      deploymentTargets: deployment,
      infoPlist: .default,
      buildableFolders: [.folder(.relativeToRoot(folder))],
      dependencies: dependencies.map { .target(name: $0) },
    )
  }
}
