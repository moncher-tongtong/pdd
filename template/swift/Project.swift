import ProjectDescription
import ProjectDescriptionHelpers

let project: Project = .init(
  name: "__NAME__",
  options: .options(disableBundleAccessors: true, disableSynthesizedResourceAccessors: true),
  packages: packages,
  settings: .settings(base: settings),
  targets: .shared + .allFeatures + .app("__NAME__"),
)
