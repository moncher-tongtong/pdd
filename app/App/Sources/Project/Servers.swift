import Foundation
import Observation
import OpenAPIRuntime
import OpenAPIURLSession

/// 붙어 본 서버예요. 창이 여럿이어도 서버마다 로그인과 줄기를 하나씩만 두고 함께 써요.
@MainActor
@Observable
final class Servers {
  private static let key = "servers"

  /// 서버마다 마지막에 보던 자리예요. 마지막에 쓴 서버가 맨 앞이에요.
  private(set) var recent: [WindowPlace]

  @ObservationIgnored private let defaults: UserDefaults
  @ObservationIgnored private let transport: any ClientTransport
  @ObservationIgnored private var sessions: [URL: Session] = [:]
  @ObservationIgnored private var hasResumed = false

  init(
    defaults: UserDefaults = .standard,
    transport: any ClientTransport = URLSessionTransport(),
  ) {
    self.defaults = defaults
    self.transport = transport
    let data = defaults.data(forKey: Self.key) ?? Data()
    recent = (try? JSONDecoder().decode([WindowPlace].self, from: data)) ?? []
  }

  /// 다른 컴퓨터의 서버마다 있는 세션이에요. 이 Mac의 서버가 어디에 떠 있는지는 `LocalServer`가 알아요.
  var remoteSessions: [ServerID: Session] {
    recent.reduce(into: [:]) { sessions, place in
      if case .remote(let url) = place.server {
        sessions[place.server] = session(at: url)
      }
    }
  }

  func session(at url: URL) -> Session {
    let session = sessions[url] ?? Session { [transport] in
      Server(url: url, transport: transport, onSignedOut: $0)
    }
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
