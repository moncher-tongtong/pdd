import PDDApi
import SwiftUI

/// 제품군 하나와 거기 든 제품이에요. 제품을 누르면 그 제품의 기능만 봐요.
struct ProductRows: View {
  let line: Components.Schemas.LineDto
  let workspace: Workspace
  @State private var isOpen = true

  var body: some View {
    Button { isOpen.toggle() } label: {
      HStack(spacing: 8) {
        Image(systemName: "chevron.right")
          .font(.caption2.weight(.semibold))
          .rotationEffect(.degrees(isOpen ? 90 : 0))
          .frame(width: 16)
          .accessibilityHidden(true)
        Text(line.label).lineLimit(1)
      }
      .foregroundStyle(.secondary)
    }
    .buttonStyle(.quietRow(isSelected: false))
    .accessibilityValue(isOpen ? "펼침" : "접힘")
    if isOpen {
      ForEach(workspace.map.map?.products.filter { $0.line == line.id } ?? []) { product in
        Button { workspace.open(product.id, on: .features) } label: {
          HStack(spacing: 8) {
            RuleGlyph(state: product.state.value1).frame(width: 16)
            Text(product.label).lineLimit(1)
            Spacer()
            RowCount(count: workspace.map.map?.features.count { $0.product == product.id } ?? 0)
          }
        }
        .buttonStyle(.quietRow(isSelected: workspace.trail.current == Spot(
          page: .features,
          item: product.id,
        )))
        .padding(.leading, 16)
      }
    }
  }
}
