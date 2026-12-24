import Foundation
import Observation

/// 마지막에 보던 자리예요. 앱을 다시 켜면 여기로 돌아와요.
@MainActor
@Observable
final class LastPlace {
  private static let key = "place"

  @ObservationIgnored private let defaults: UserDefaults
  @ObservationIgnored private var hasResumed = false

  init(defaults: UserDefaults = .standard) {
    self.defaults = defaults
  }

  /// 앱을 켜고 처음 여는 창에서는 마지막에 보던 자리로 돌아가요. 맥이 되살린 창이 있으면 그 창이 처음이라서 돌려줄 것이 없어요.
  func resumed() -> WindowPlace? {
    defer { hasResumed = true }
    guard !hasResumed, let data = defaults.data(forKey: Self.key) else { return nil }
    return try? JSONDecoder().decode(WindowPlace.self, from: data)
  }

  /// 프로젝트의 목록으로 나왔으면 자리가 없어요. 다음에 켤 때도 목록에서 시작해요.
  func remember(_ place: WindowPlace?) {
    hasResumed = true
    defaults.set(place.flatMap { try? JSONEncoder().encode($0) }, forKey: Self.key)
  }
}
