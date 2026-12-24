import SwiftUI

extension View {
  /// 글칸을 둘러싼 자리를 눌러도 적기 시작해요. 글칸은 글자 높이만큼만 눌려서 손가락으로 맞히기 어려워요.
  func fieldRoom(focus: @escaping () -> Void) -> some View {
    #if os(macOS)
    self
    #else
    background {
      Button(action: focus) { Color.clear.contentShape(.rect) }
        .buttonStyle(.plain)
        .accessibilityHidden(true)
    }
    #endif
  }
}
