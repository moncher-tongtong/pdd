import SwiftUI

extension View {
  /// SwiftUI의 같은 이름보다 먼저 불려서, 흐린 글을 `Theme.secondary`로 적어요.
  ///
  /// 창의 뿌리에서 한 번에 정하면 도구 막대의 꺼진 버튼과 `.borderless` 버튼까지 글의 색으로 칠해져요.
  func foregroundStyle(_ level: HierarchicalShapeStyle) -> some View {
    modifier(Leveled(level: level))
  }
}

/// 제네릭이라서 위에 더한 것이 아니라 SwiftUI의 `foregroundStyle`을 불러요.
private struct Leveled<Level: ShapeStyle>: ViewModifier {
  let level: Level

  func body(content: Content) -> some View {
    content.foregroundStyle(level).foregroundStyle(.primary, Theme.secondary, .tertiary)
  }
}
