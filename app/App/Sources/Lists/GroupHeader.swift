import SwiftUI

/// 줄이 밀려도 위에 남아 있는 묶음의 이름이에요.
struct GroupHeader: View {
  let title: String
  let count: Int

  var body: some View {
    HStack(spacing: 8) {
      Text(title).fontWeight(.medium)
      Text(count, format: .number).foregroundStyle(.secondary).monospacedDigit()
      Spacer()
    }
    .padding(.horizontal, 20)
    .frame(minHeight: 36)
    .background(Theme.raised)
    .accessibilityElement(children: .combine)
    .accessibilityAddTraits(.isHeader)
  }
}
