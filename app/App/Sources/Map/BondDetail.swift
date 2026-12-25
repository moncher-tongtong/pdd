import PDDApi
import SwiftUI

/// 결합 하나와 그 결합을 만든 코드의 연결이에요.
struct BondDetail: View {
  let bond: Bond
  let desk: MapDesk

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      Text(LinkSort(bond.kind.value1).label).font(.callout).foregroundStyle(.secondary)
      HStack(spacing: 8) {
        jump(bond.from)
        Image(systemName: "arrow.right").foregroundStyle(.tertiary).accessibilityHidden(true)
        jump(bond.to)
      }
      .font(.title3)
      .fontWeight(.semibold)
    }
    RuleList(rules: bond.rules)
    DetailSection(title: "이 연결이 있는 코드") {
      ForEach(bond.basis, id: \.id) { Text("\($0.from) → \($0.to)") }
    }
  }

  private func jump(_ end: BondEnd) -> some View {
    Button(end.label) { desk.pick(.node(end.id)) }.buttonStyle(.touch(.plain))
  }
}
