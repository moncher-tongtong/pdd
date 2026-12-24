import SwiftUI

/// 창이 떠 있는 동안 지금의 프로젝트에 새로 생긴 일을 알려요.
struct FollowsNotices: ViewModifier {
  @State private var watch: NoticeWatch
  @Environment(Notifier.self) private var notifier
  @Environment(\.openedPlace) private var place
  @Environment(\.appearsActive) private var isFront

  init(window: WindowDesk, server: Server) {
    _watch = State(initialValue: NoticeWatch(window, on: server))
  }

  func body(content: Content) -> some View {
    content
      .onChange(of: isFront, initial: true) { watch.isFront = isFront }
      .task(id: place.wrappedValue) {
        if let place = place.wrappedValue {
          await notifier.follow(watch, in: place)
        }
      }
  }
}
