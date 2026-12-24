import PDDApi
import SwiftUI

/// 고른 노드로 들어오거나 나가는 결합의 건너편이에요. 누르면 건너편을 골라요.
struct BondEnds: View {
  let incoming: [Connection]
  let outgoing: [Connection]
  let desk: MapDesk

  var body: some View {
    if !incoming.isEmpty {
      DetailSection(title: "들어오는 연결") {
        ForEach(incoming, id: \.self) { row($0, symbol: "arrow.down.left") }
      }
    }
    if !outgoing.isEmpty {
      DetailSection(title: "나가는 연결") {
        ForEach(outgoing, id: \.self) { row($0, symbol: "arrow.up.right") }
      }
    }
  }

  private func row(_ end: Connection, symbol: String) -> some View {
    Button { desk.pick(.node(end.id)) } label: {
      HStack(spacing: 8) {
        Image(systemName: symbol).foregroundStyle(.tertiary).accessibilityHidden(true)
        Text(end.label)
        Spacer()
        Text(LinkSort(end.kind.value1).label).foregroundStyle(.secondary)
      }
    }
    .buttonStyle(.quietRow(isSelected: false))
    .padding(.horizontal, -8)
  }
}
