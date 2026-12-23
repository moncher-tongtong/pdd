import SwiftUI

/// 버튼이나 명령 옆에 붙는 단축키예요.
struct KeyHint: View {
  let keys: String

  var body: some View {
    Text(keys)
      .font(.caption)
      .foregroundStyle(.secondary)
      .padding(.horizontal, 5)
      .padding(.vertical, 1)
      .background(Theme.hovered, in: .rect(cornerRadius: 4))
      .accessibilityHidden(true)
  }
}
