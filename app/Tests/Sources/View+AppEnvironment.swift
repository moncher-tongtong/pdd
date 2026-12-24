import SwiftUI
@testable import PDD

extension View {
  /// 앱이 창마다 넣어 주는 것이에요. 서버는 띄우지 않아요.
  func appEnvironment(_ defaults: UserDefaults) -> some View {
    environment(Notifier(defaults: defaults))
      .environment(Servers(defaults: defaults))
      .environment(LocalServer(defaults: defaults))
  }
}
