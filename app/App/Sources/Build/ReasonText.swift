import SwiftUI

/// 하지 못한 까닭이에요. 첫 줄 아래에 이어지는 도구의 말은 고정폭으로 보여 줘요.
struct ReasonText: View {
  let text: String

  var body: some View {
    let output = text.dropFirst(text.firstLine.count + 1)
    VStack(alignment: .leading, spacing: 8) {
      Text(text.firstLine.inlineMarkdown).lineSpacing(3).textSelection(.enabled)
      if !output.isEmpty {
        CodeText(text: String(output))
      }
    }
  }
}
