import SwiftUI
@testable import PDD

extension View {
  /// 앱이 창마다 넣어 주는 것이에요.
  func appEnvironment(
    _ defaults: UserDefaults,
    session: Session,
    notifier: Notifier? = nil,
  ) -> some View {
    environment(session)
      .environment(LastPlace(defaults: defaults))
      .environment(notifier ?? Notifier(session: session, defaults: defaults))
  }
}
