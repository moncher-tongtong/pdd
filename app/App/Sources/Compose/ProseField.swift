import SwiftUI

/// 테두리 없이 여러 줄을 적는 칸이에요. 적은 만큼 커지다가 줄 수를 넘으면 안에서 밀려요. `TextField`는 Return으로 줄을 바꾸지 못해요.
struct ProseField: View {
  /// `TextEditor`가 글 위아래에 스스로 두는 틈이에요.
  #if os(macOS)
  private static let gap = 0.0
  #else
  private static let gap = 8.0
  #endif

  let title: String
  let prompt: String
  @Binding var text: String
  let lines: ClosedRange<Int>
  /// 줄 수를 넘어도 커져요. 밀어서 보는 양식에 놓을 때 켜야 적는 자리가 가려지지 않게 양식이 밀려요.
  let isEndless: Bool
  /// `Text`와 `TextEditor`는 정해 주지 않으면 줄 높이가 서로 달라서 `Text`로 잰 높이에 마지막 줄이 들어가지 않아요.
  @Fitted private var lineHeight: Double

  init(
    title: String,
    prompt: String,
    text: Binding<String>,
    lines: ClosedRange<Int>,
    isEndless: Bool = false,
    lineHeight: Double,
  ) {
    self.title = title
    self.prompt = prompt
    _text = text
    self.lines = lines
    self.isEndless = isEndless
    _lineHeight = Fitted(wrappedValue: lineHeight)
  }

  var body: some View {
    // 빈칸을 붙여서 줄을 막 바꿔 비어 있는 마지막 줄도 재요.
    Text(text.isEmpty ? prompt : text + " ")
      .foregroundStyle(.secondary)
      .opacity(text.isEmpty ? 1 : 0)
      .lineLimit(isEndless ? lines.lowerBound ... .max : lines)
      .frame(maxWidth: .infinity, alignment: .topLeading)
      .accessibilityHidden(true)
      .overlay {
        TextEditor(text: $text)
          .scrollContentBackground(.hidden)
          .scrollDisabled(isEndless)
          .clipped()
          // 스크롤 막대가 늘 보이는 Mac에서는 한 줄인 칸에도 막대가 점처럼 생겨요.
          .scrollIndicators(.never)
          .padding(.horizontal, -5)
          .padding(.vertical, -Self.gap)
          .accessibilityLabel(title)
          .accessibilityHint(prompt)
      }
      .lineHeight(.exact(points: lineHeight))
  }
}
