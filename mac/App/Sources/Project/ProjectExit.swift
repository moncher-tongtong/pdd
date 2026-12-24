import SwiftUI

/// 붙지 못했거나 아직 로그인하지 않은 프로젝트에서 나갈 길을 아래에 둬요. 새 창을 열 수 있으면 필요 없어요.
struct ProjectExit: ViewModifier {
  private let open: ProjectOpener = .init()

  func body(content: Content) -> some View {
    content
      .frame(maxWidth: .infinity, maxHeight: .infinity)
      .safeAreaBar(edge: .bottom) {
        if open.replacesWindow {
          Button("다른 프로젝트 열기") { open(nil) }.padding(.bottom, 12)
        }
      }
  }
}
