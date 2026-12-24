import SwiftUI

/// 앱을 켤 때 떠 있는 창을 스플래시로 덮어요. 창은 그 밑에서 미리 준비해요.
struct OpensWithSplash: ViewModifier {
  @Binding var isOpening: Bool

  func body(content: Content) -> some View {
    content
      #if os(macOS)
      // 도구 막대는 창의 내용보다 위에 있어서 덮이지 않아요.
      .toolbarVisibility(isOpening ? .hidden : .automatic, for: .windowToolbar)
      #endif
      .overlay {
        if isOpening {
          SplashView {
            withAnimation(.easeOut(duration: 0.35)) { isOpening = false }
          }
        }
      }
  }
}
