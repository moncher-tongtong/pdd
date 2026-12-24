import SwiftUI

extension View {
  /// 목록의 줄 끝에 놓는 것이에요. 줄마다 길이가 달라도 앞에 있는 것이 나란히 놓여요.
  func tailColumn(width: Double) -> some View {
    modifier(TailColumn(width: width))
  }
}

private struct TailColumn: ViewModifier {
  @Fitted private var width: Double
  @Environment(\.dynamicTypeSize) private var typeSize

  init(width: Double) {
    _width = Fitted(wrappedValue: width)
  }

  func body(content: Content) -> some View {
    // 글자를 아주 크게 키우면 `ListLine`이 제목 아래로 내려서 끝을 맞출 것이 없어요.
    content.frame(width: typeSize.isAccessibilitySize ? nil : width, alignment: .trailing)
  }
}
