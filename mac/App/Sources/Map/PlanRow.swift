import SwiftUI

/// 자리에 붙은 아이디어나 작업 하나와 지금 상태예요.
struct PlanRow: View {
  let title: String
  let status: StatusGlyph
  let open: () -> Void
  @Environment(\.dynamicTypeSize) private var typeSize

  var body: some View {
    let texts = typeSize.isAccessibilitySize
      ? AnyLayout(VStackLayout(alignment: .leading, spacing: 4))
      : AnyLayout(HStackLayout(alignment: .firstTextBaseline, spacing: 24))
    Button(action: open) {
      HStack(alignment: .firstTextBaseline, spacing: 8) {
        status.alignmentGuide(.firstTextBaseline) { $0[.bottom] - 2 }.accessibilityHidden(true)
        texts {
          Text(title)
            .lineLimit(typeSize.isAccessibilitySize ? nil : 2)
            .frame(maxWidth: .infinity, alignment: .leading)
          Text(status.label).font(.callout).foregroundStyle(.secondary).fixedSize()
        }
      }
    }
    .buttonStyle(.quietRow(isSelected: false))
  }
}
