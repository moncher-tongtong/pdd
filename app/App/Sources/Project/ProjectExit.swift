import SwiftUI

/// 이 서버에서 나가 다른 서버를 고르는 길을 아래에 둬요. 새 창을 열 수 있으면 필요 없어요.
struct ProjectExit: ViewModifier {
  private let open: ProjectOpener = .init()

  func body(content: Content) -> some View {
    content
      .frame(maxWidth: .infinity, maxHeight: .infinity)
      .safeAreaBar(edge: .bottom) {
        if open.replacesWindow {
          Button("다른 서버 고르기") { open(nil) }.padding(.bottom, 12)
        }
      }
  }
}
