import SwiftUI

extension View {
  /// 한 줄에 맞춰 뒤를 줄여요. 글자를 아주 크게 키웠으면 남는 것이 거의 없어서 줄을 바꿔 모두 보여 줘요.
  func oneLine() -> some View {
    modifier(OneLine())
  }

  /// 고른 것만 보이는 메뉴예요. 한 줄로만 보여 줄 수 있어서, 더 키우면 화면을 넘어가는 크기에서는 그만 커져요.
  func menuLine() -> some View {
    labelsHidden()
      .fixedSize()
      .dynamicTypeSize(...DynamicTypeSize.accessibility2)
  }
}

private struct OneLine: ViewModifier {
  @Environment(\.dynamicTypeSize) private var typeSize

  func body(content: Content) -> some View {
    content.lineLimit(typeSize.isAccessibilitySize ? nil : 1)
  }
}
