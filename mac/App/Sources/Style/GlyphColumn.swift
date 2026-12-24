import SwiftUI

extension View {
  /// 줄 앞에 놓는 그림의 자리예요. 그림의 크기가 달라도 글자가 나란히 시작해요.
  func glyphColumn(width: Double = 16) -> some View {
    modifier(GlyphColumn(width: width))
  }
}

private struct GlyphColumn: ViewModifier {
  @Fitted private var width: Double

  init(width: Double) {
    _width = Fitted(wrappedValue: width)
  }

  func body(content: Content) -> some View {
    content.frame(width: width)
  }
}
