import SwiftUI

extension View {
  /// 본문 아래에 떠서 읽는 동안에도 남아 있는 막대예요. `safeAreaBar(edge: .bottom)`에 놓아요.
  func floatingBar() -> some View {
    modifier(FloatingBar())
  }
}

private struct FloatingBar: ViewModifier {
  @Narrow private var isNarrow

  func body(content: Content) -> some View {
    content
      .barText()
      .padding(.horizontal, 16)
      .padding(.vertical, 12)
      .glassEffect(in: .rect(cornerRadius: 18))
      .overlay { RoundedRectangle(cornerRadius: 18).strokeBorder(Theme.hairline) }
      .frame(maxWidth: 680)
      .padding(.horizontal, isNarrow ? 12 : 24)
      .padding(.bottom, isNarrow ? 8 : 16)
  }
}
