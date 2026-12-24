import SwiftUI

/// 누른 알림을 이 창에서 열 수 있게 하고, 이 창에서 보고 있는 일은 알리지 않게 해요.
struct TakesNotices: ViewModifier {
  let window: WindowDesk
  @Environment(Notifier.self) private var notifier
  @Environment(\.openedPlace) private var place
  @Environment(\.appearsActive) private var isFront

  func body(content: Content) -> some View {
    content
      .onChange(of: isFront, initial: true) {
        if let server = place.wrappedValue?.server {
          notifier.take(window, on: server, isFront: isFront)
        }
      }
      .onDisappear { notifier.forget(window) }
  }
}
