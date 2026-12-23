import Foundation
import Observation

/// 열었던 프로젝트예요. 마지막에 연 것이 맨 앞이에요.
@MainActor
@Observable
final class Projects {
  private static let key = "recentProjects"

  private(set) var recent: [Project]

  @ObservationIgnored private let defaults: UserDefaults
  @ObservationIgnored private var hasResumed = false

  init(defaults: UserDefaults = .standard) {
    self.defaults = defaults
    recent = (defaults.stringArray(forKey: Self.key) ?? []).compactMap(Project.init(rawValue:))
  }

  /// 앱을 켜고 처음 여는 창에서는 마지막에 보던 프로젝트로 돌아가요.
  func resumed() -> Project? {
    defer { hasResumed = true }
    return hasResumed ? nil : recent.first
  }

  func remember(_ project: Project) {
    keep([project] + recent.filter { $0 != project })
  }

  func forget(_ project: Project) {
    keep(recent.filter { $0 != project })
  }

  private func keep(_ projects: [Project]) {
    recent = projects
    defaults.set(projects.map(\.rawValue), forKey: Self.key)
  }
}
