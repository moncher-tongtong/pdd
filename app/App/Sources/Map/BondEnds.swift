import PDDApi
import SwiftUI

/// 이 노드로 들어오거나 나가는 결합의 건너편이에요. 누르면 건너편을 골라요.
struct BondEnds: View {
  let id: String
  let map: ProductMap
  let desk: MapDesk

  var body: some View {
    let incoming = map.bonds.filter { $0.to == id }
    let outgoing = map.bonds.filter { $0.from == id }
    if !incoming.isEmpty {
      DetailSection(title: "들어오는 연결") {
        ForEach(incoming, id: \.self) { row($0, end: $0.from, symbol: "arrow.down.left") }
      }
    }
    if !outgoing.isEmpty {
      DetailSection(title: "나가는 연결") {
        ForEach(outgoing, id: \.self) { row($0, end: $0.to, symbol: "arrow.up.right") }
      }
    }
  }

  private func row(_ bond: Bond, end: String, symbol: String) -> some View {
    Button { desk.pick(.node(end)) } label: {
      HStack(spacing: 8) {
        Image(systemName: symbol).foregroundStyle(.tertiary).accessibilityHidden(true)
        Text(map.label(of: end) ?? end)
        Spacer()
        Text(LinkSort(bond.kind.value1).label).foregroundStyle(.secondary)
      }
    }
    .buttonStyle(.quietRow(isSelected: false))
    .padding(.horizontal, -8)
  }
}
