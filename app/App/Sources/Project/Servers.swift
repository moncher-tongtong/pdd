import Foundation
import Observation

/// 붙어 본 서버예요. 창이 여럿이어도 서버마다 로그인과 줄기를 하나씩만 두고 함께 써요.
@MainActor
@Observable
final class Servers {
  private static let key = "servers"

  /// 서버마다 마지막에 보던 자리예요. 마지막에 쓴 서버가 맨 앞이에요.
  private(set) var recent: [WindowPlace]

  @ObservationIgnored private let defaults: UserDefaults
  @ObservationIgnored private var sessions: [URL: Session] = [:]
  @ObservationIgnored private var hasResumed = false

  init(defaults: UserDefaults = .standard) {
    self.defaults = defaults
    let data = defaults.data(forKey: Self.key) ?? Data()
    recent = (try? JSONDecoder().decode([WindowPlace].self, from: data)) ?? []
  }

  func session(at url: URL) -> Session {
    let session = sessions[url] ?? Session { Server(url: url, onSignedOut: $0) }
    sessions[url] = session
    return session
  }

  /// 앱을 켜고 처음 여는 창에서는 마지막에 보던 자리로 돌아가요. 맥이 되살린 창이 있으면 그 창이 처음이라서 돌려줄 것이 없어요.
  func resumed() -> WindowPlace? {
    defer { hasResumed = true }
    return hasResumed ? nil : recent.first
  }

  func remember(_ place: WindowPlace) {
    hasResumed = true
    keep([place] + recent.filter { $0.server != place.server })
  }

  func forget(_ server: ServerID) {
    keep(recent.filter { $0.server != server })
  }

  private func keep(_ places: [WindowPlace]) {
    recent = places
    defaults.set(try? JSONEncoder().encode(places), forKey: Self.key)
  }
}
