import SwiftUI

/// 테두리 없이 여러 줄을 적는 칸이에요. 적은 만큼 커지다가 줄 수를 넘으면 안에서 밀려요. `TextField`는 Return으로 줄을 바꾸지 못해요.
struct ProseField: View {
  let title: String
  let prompt: String
  @Binding var text: String
  let lines: ClosedRange<Int>
  /// `Text`와 `TextEditor`는 정해 주지 않으면 줄 높이가 서로 달라서 `Text`로 잰 높이에 마지막 줄이 들어가지 않아요.
  let lineHeight: Double

  var body: some View {
    // 빈칸을 붙여서 줄을 막 바꿔 비어 있는 마지막 줄도 재요.
    Text(text.isEmpty ? prompt : text + " ")
      .foregroundStyle(.secondary)
      .opacity(text.isEmpty ? 1 : 0)
      .lineLimit(lines)
      .frame(maxWidth: .infinity, alignment: .topLeading)
      .accessibilityHidden(true)
      .overlay {
        TextEditor(text: $text)
          .scrollContentBackground(.hidden)
          // 스크롤 막대가 늘 보이는 Mac에서는 한 줄인 칸에도 막대가 점처럼 생겨요.
          .scrollIndicators(.never)
          .padding(.horizontal, -5)
          .accessibilityLabel(title)
          .accessibilityHint(prompt)
      }
      .lineHeight(.exact(points: lineHeight))
  }
}
