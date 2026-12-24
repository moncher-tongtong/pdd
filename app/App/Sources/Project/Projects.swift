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
    // 끝에 `/`가 붙은 채로 남긴 주소가 있으면 같은 서버가 둘이 돼요.
    recent = (defaults.stringArray(forKey: Self.key) ?? []).compactMap(Project.init(rawValue:))
      .reduce(into: []) { recent, project in
        if !recent.contains(project) {
          recent.append(project)
        }
      }
  }

  /// 앱을 켜고 처음 여는 창에서는 마지막에 보던 프로젝트로 돌아가요. 맥이 되살린 창이 있으면 그 창이 처음이라서 돌려줄 것이 없어요.
  func resumed() -> Project? {
    defer { hasResumed = true }
    return hasResumed ? nil : recent.first
  }

  func remember(_ project: Project) {
    hasResumed = true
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
