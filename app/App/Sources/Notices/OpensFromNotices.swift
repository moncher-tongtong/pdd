import SwiftUI

/// 알림을 누르면 그 알림이 온 프로젝트가 열리게 해요.
struct OpensFromNotices: ViewModifier {
  @Environment(Notifier.self) private var notifier
  private let open: ProjectOpener = .init()

  func body(content: Content) -> some View {
    content.onAppear { notifier.raise = { open($0) } }
  }
}
