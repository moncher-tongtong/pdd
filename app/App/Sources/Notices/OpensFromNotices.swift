import SwiftUI

extension EnvironmentValues {
  /// 창이 연 프로젝트예요. 아직 고르지 않았으면 없어요.
  @Entry var project: Project?
}

/// 알림을 누르면 그 알림이 온 프로젝트가 열리게 해요.
struct OpensFromNotices: ViewModifier {
  let project: Project?
  @Environment(Notifier.self) private var notifier
  private let open: ProjectOpener = .init()

  func body(content: Content) -> some View {
    content
      .environment(\.project, project)
      .onAppear { notifier.raise = { open($0) } }
  }
}
