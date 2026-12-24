import Core
import Observation

/// 모두 켜져 있다가 원격에서 새 값을 받으면 `off`가 꺼지는 플래그예요.
@MainActor
@Observable
final class FlagsWithout: RemoteFlags {
  private let off: [Flag]
  private var isRefreshed = false

  init(_ off: [Flag]) {
    self.off = off
  }

  func isOn(_ flag: Flag) -> Bool {
    !isRefreshed || !off.contains(flag)
  }

  func refresh() async {
    isRefreshed = true
  }
}
