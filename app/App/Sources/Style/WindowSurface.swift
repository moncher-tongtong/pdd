import SwiftUI

extension View {
  /// 창의 바탕이에요. 창의 크기를 바꿀 수 있는 맥에서는 가장 작은 크기도 정해요.
  func windowSurface() -> some View {
    #if os(macOS)
    frame(minWidth: 900, minHeight: 560).containerBackground(Theme.surface, for: .window)
    #else
    frame(maxWidth: .infinity, maxHeight: .infinity).background(Theme.surface)
    #endif
  }

  /// 도구 막대가 내용의 바탕 위에 그대로 놓여요. 맥이 아니면 시스템이 처음부터 그렇게 놓아요.
  func bareToolbar() -> some View {
    #if os(macOS)
    toolbarBackgroundVisibility(.hidden, for: .windowToolbar)
    #else
    self
    #endif
  }
}
