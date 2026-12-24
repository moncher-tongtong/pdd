import SwiftUI

extension View {
  /// 글자를 적는 칸의 바탕이에요. 적고 있으면 테두리가 짙어져요.
  func fieldBox() -> some View {
    modifier(FieldBox())
  }

  /// 모양을 정하지 않은 글칸의 테두리예요. 맥에는 처음부터 있어요.
  func bezeled() -> some View {
    #if os(macOS)
    self
    #else
    fieldBox()
    #endif
  }
}

private struct FieldBox: ViewModifier {
  @FocusState private var isFocused: Bool

  func body(content: Content) -> some View {
    content
      // 여러 줄을 적는 칸은 옆에 놓인 것의 높이까지 눌려서 글자가 잘려요.
      .fixedSize(horizontal: false, vertical: true)
      .focused($isFocused)
      .padding(.horizontal, 10)
      .padding(.vertical, 7)
      .frame(minHeight: Device.hitSize)
      .fieldRoom { isFocused = true }
      .raisedBox(cornerRadius: 8, edge: isFocused ? Theme.accent : Theme.edge)
      .followsTyping(while: isFocused)
  }
}
