import SwiftUI

/// 접었는지 펼쳤는지 알려요.
struct FoldMark: View {
  let isOpen: Bool

  var body: some View {
    Image(systemName: "chevron.right")
      .font(.system(size: 9, weight: .semibold))
      .foregroundStyle(.tertiary)
      .rotationEffect(.degrees(isOpen ? 90 : 0))
      .accessibilityHidden(true)
  }
}
