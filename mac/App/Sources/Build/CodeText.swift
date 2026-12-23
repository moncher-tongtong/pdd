import SwiftUI

/// 명령이나 도구가 내놓은 글이에요. 적힌 줄 그대로 고정폭으로 보여 줘요.
struct CodeText: View {
  let text: String

  var body: some View {
    Text(text)
      .font(.system(size: 12, design: .monospaced))
      .lineSpacing(3)
      .textSelection(.enabled)
      .fixedSize(horizontal: false, vertical: true)
      .padding(.horizontal, 12)
      .padding(.vertical, 10)
      .codeBox()
  }
}

extension View {
  func codeBox() -> some View {
    frame(maxWidth: .infinity, alignment: .leading)
      .background(Theme.raised, in: .rect(cornerRadius: 8))
      .overlay { RoundedRectangle(cornerRadius: 8).strokeBorder(Theme.hairline) }
  }
}
