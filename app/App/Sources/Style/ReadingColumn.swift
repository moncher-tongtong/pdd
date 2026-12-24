import SwiftUI

extension View {
  /// 글을 길게 읽는 화면의 폭과 여백이에요. 좁으면 여백을 줄여 글에 자리를 더 줘요.
  func readingColumn() -> some View {
    modifier(ReadingColumn())
  }
}

private struct ReadingColumn: ViewModifier {
  @Narrow private var isNarrow

  func body(content: Content) -> some View {
    content
      .frame(maxWidth: 680, alignment: .leading)
      .padding(.horizontal, isNarrow ? 20 : 36)
      .padding(.vertical, isNarrow ? 16 : 24)
      .frame(maxWidth: .infinity)
  }
}
