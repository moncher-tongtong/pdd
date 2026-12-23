import SwiftUI

/// 누르면 아래에 자세한 내용이 펼쳐지는 일이에요.
struct FoldedStep<Detail: View>: View {
  let text: String
  let isOpen: Bool
  let toggle: () -> Void
  @ContentBuilder let detail: Detail

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      Button(action: toggle) {
        HStack(spacing: 6) {
          ToolText(text: text)
          FoldMark(isOpen: isOpen)
        }
        .contentShape(.rect)
      }
      .buttonStyle(.plain)
      .accessibilityValue(isOpen ? "펼침" : "접힘")
      if isOpen {
        detail.padding(.bottom, 6)
      }
    }
  }
}
