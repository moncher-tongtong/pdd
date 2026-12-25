import SwiftUI

/// 더한 줄과 뺀 줄의 수예요. 없는 쪽은 보여 주지 않아요.
struct LineCounts: View {
  let added: Int
  let removed: Int

  var body: some View {
    HStack(spacing: 6) {
      if added > 0 {
        Text("+\(added)").foregroundStyle(Theme.passed).accessibilityLabel("추가된 줄 \(added)개")
      }
      if removed > 0 {
        Text("−\(removed)").foregroundStyle(Theme.returned).accessibilityLabel("지워진 줄 \(removed)개")
      }
    }
    .font(.callout)
    .monospacedDigit()
  }
}
