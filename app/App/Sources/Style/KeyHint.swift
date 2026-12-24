import SwiftUI

/// 버튼이나 명령 옆에 붙는 단축키예요. 자판을 붙여 쓰는 일이 드문 좁거나 낮은 화면에서는 자리를 내줘요.
struct KeyHint: View {
  let keys: String
  @Environment(\.horizontalSizeClass) private var width
  @Low private var isLow

  var body: some View {
    if width != .compact, !isLow {
      // iOS는 ↩를 그림 문자로 그려서, 글자로 그리라고 적어 줘요.
      Text(keys.replacing("↩", with: "↩\u{FE0E}"))
        .font(.caption)
        .opacity(0.7)
        .padding(.horizontal, 5)
        .padding(.vertical, 1)
        .background(Theme.hovered, in: .rect(cornerRadius: 4))
        .accessibilityHidden(true)
    }
  }
}
