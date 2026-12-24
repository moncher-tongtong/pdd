import SwiftUI

extension View {
  /// 본문 아래를 덮는 막대의 글자예요. 낮은 화면에서 본문만큼 크게 키우면 본문을 볼 자리가 남지 않아서 덜 키워요.
  func barText() -> some View {
    modifier(BarText())
  }
}

private struct BarText: ViewModifier {
  @Low private var isLow

  func body(content: Content) -> some View {
    content.dynamicTypeSize(...(isLow ? DynamicTypeSize.xxxLarge : .accessibility5))
  }
}
