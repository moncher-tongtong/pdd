import SwiftUI

/// 창이 떠 있는 동안 그 창의 서버에 새로 생긴 일을 알려요.
struct FollowsNotices: ViewModifier {
  @State private var watch: NoticeWatch
  @Environment(Notifier.self) private var notifier
  @Environment(\.project) private var project
  @Environment(\.appearsActive) private var isFront

  init(workspace: Workspace) {
    _watch = State(initialValue: NoticeWatch(workspace))
  }

  func body(content: Content) -> some View {
    content
      .onChange(of: isFront, initial: true) { watch.isFront = isFront }
      .task {
        if let project {
          await notifier.follow(watch, in: project)
        }
      }
  }
}
