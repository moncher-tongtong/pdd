import PDDApi
import SwiftUI

/// 한 깊이의 맵이에요. 고르거나 가리킨 것과 이어진 것만 또렷하게 보여요.
struct MapBoard: View {
  let shape: MapShape
  let desk: MapDesk

  var body: some View {
    let light = desk.lit.map { Spotlight(on: $0, in: shape) }
    let focus = shape.nodes.first { desk.picked == .node($0.card.key) }?.card.rect
    Board(bounds: shape.bounds, focus: focus) {
      ForEach(shape.boxes, id: \.card.key) { box in
        target(.node(box.card.key)) {
          BoxFace(box: box, isPicked: desk.picked == .node(box.card.key))
        }
        .placed(at: box.card.rect)
      }
      ForEach(shape.bonds, id: \.indices) { bond in
        let isLit = light?.bonds.contains(bond.indices) == true
        target(.bond(bond.indices)) {
          BondFace(bond: bond, isPicked: desk.picked == .bond(bond.indices), isLit: isLit)
        }
        .accessibilityLabel(shape.name(of: bond))
        .opacity(light == nil || isLit ? 1 : 0.35)
      }
      ForEach(shape.bonds, id: \.indices) { bond in
        BondTag(bond: bond, isFaded: light?.bonds.contains(bond.indices) == false)
      }
      ForEach(shape.nodes, id: \.card.key) { node in
        let isLit = light?.nodes.contains(node.card.key) == true
        target(.node(node.card.key)) {
          CardFace(
            card: node.card,
            isPicked: desk.picked == .node(node.card.key),
            isLit: isLit,
          )
        }
        .placed(at: node.card.rect)
        .opacity(light == nil || isLit ? 1 : 0.35)
      }
    }
    .animation(.easeOut(duration: 0.12), value: light)
  }

  private func target(_ target: MapTarget, @ContentBuilder label: () -> some View) -> some View {
    Button { desk.toggle(target) } label: { label() }
      .buttonStyle(.plain)
      .onHover { desk.hovered = $0 ? target : nil }
      .accessibilityAddTraits(desk.picked == target ? .isSelected : [])
  }
}
