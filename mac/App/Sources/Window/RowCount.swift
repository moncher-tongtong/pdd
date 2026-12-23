import SwiftUI

/// 사이드바의 줄 끝에 적는 수예요.
struct RowCount: View {
  let count: Int

  var body: some View {
    Text(count, format: .number)
      .font(.callout)
      .foregroundStyle(.secondary)
      .monospacedDigit()
  }
}
