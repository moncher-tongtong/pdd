import SwiftUI

extension View {
  /// 글자를 적는 칸의 바탕이에요. 적고 있으면 테두리가 짙어져요.
  func fieldBox() -> some View {
    modifier(FieldBox())
  }
}

private struct FieldBox: ViewModifier {
  @FocusState private var isFocused: Bool

  func body(content: Content) -> some View {
    content
      .focused($isFocused)
      .padding(.horizontal, 10)
      .padding(.vertical, 7)
      .background(Theme.raised, in: .rect(cornerRadius: 8))
      .overlay {
        RoundedRectangle(cornerRadius: 8)
          .strokeBorder(isFocused ? Theme.accent : Theme.edge)
      }
  }
}
