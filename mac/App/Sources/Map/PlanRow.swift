import SwiftUI

/// 자리에 붙은 아이디어나 작업 하나와 지금 상태예요.
struct PlanRow: View {
  let title: String
  let status: StatusGlyph
  let open: () -> Void

  var body: some View {
    Button(action: open) {
      HStack(alignment: .firstTextBaseline, spacing: 8) {
        status.alignmentGuide(.firstTextBaseline) { $0[.bottom] - 2 }.accessibilityHidden(true)
        Text(title).lineLimit(2)
        Spacer(minLength: 8)
        Text(status.label).font(.callout).foregroundStyle(.secondary).fixedSize()
      }
    }
    .buttonStyle(.quietRow(isSelected: false))
  }
}
