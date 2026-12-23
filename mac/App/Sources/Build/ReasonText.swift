import SwiftUI

/// 하지 못한 까닭이에요. 도구가 내놓은 말이 섞여 여러 줄이면 고정폭으로 보여 줘요.
struct ReasonText: View {
  let text: String

  var body: some View {
    if text.contains(where: \.isNewline) {
      CodeText(text: text)
    } else {
      Text(text.inlineMarkdown).lineSpacing(3).textSelection(.enabled)
    }
  }
}
