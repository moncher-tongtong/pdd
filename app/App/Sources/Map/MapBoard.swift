import PDDApi
import SwiftUI

/// 한 깊이의 맵이에요. 고르거나 가리킨 것과 이어진 것을 짚어 주고, 고르면 나머지를 흐리게 해요.
struct MapBoard: View {
  let shape: MapShape
  let desk: MapDesk

  var body: some View {
    let picked = desk.picked
    let light = desk.lit.map { Spotlight(on: $0, in: shape) }
    let names = shape.names
    let isFading = picked != nil
    Board(bounds: shape.bounds, focus: focus(on: picked), clear: { desk.pick(nil) }) {
      ForEach(shape.boxes, id: \.card.key) { box in
        let isPicked = picked == .node(box.card.key)
        target(.node(box.card.key), isPicked: isPicked) { BoxFace(box: box, isPicked: isPicked) }
          .placed(at: box.card.rect)
      }
      ForEach(shape.bonds, id: \.indices) { bond in
        let isPicked = picked == .bond(bond.indices)
        let isLit = light?.bonds.contains(bond.indices) == true
        target(.bond(bond.indices), isPicked: isPicked) {
          BondFace(bond: bond, isPicked: isPicked, isLit: isLit)
        }
        .onHover { desk.hovered = $0 ? .bond(bond.indices) : nil }
        .accessibilityLabel(bond.spoken(with: names))
        .opacity(!isFading || isLit ? 1 : 0.35)
      }
      ForEach(shape.bonds, id: \.indices) { bond in
        BondTag(bond: bond, isFaded: isFading && light?.bonds.contains(bond.indices) != true)
      }
      ForEach(shape.nodes, id: \.card.key) { node in
        let isPicked = picked == .node(node.card.key)
        let isLit = light?.nodes.contains(node.card.key) == true
        target(.node(node.card.key), isPicked: isPicked) {
          CardFace(card: node.card, isPicked: isPicked, isLit: isLit)
        }
        .onHover { desk.hovered = $0 ? .node(node.card.key) : nil }
        .placed(at: node.card.rect)
        .opacity(!isFading || isLit ? 1 : 0.35)
      }
    }
    .animation(.easeOut(duration: 0.12), value: light)
  }

  private func focus(on picked: MapTarget?) -> MapRect? {
    guard case .node(let key) = picked else { return nil }
    return (shape.nodes.map(\.card) + shape.boxes.map(\.card)).first { $0.key == key }?.rect
  }

  private func target(
    _ target: MapTarget,
    isPicked: Bool,
    @ContentBuilder label: () -> some View,
  ) -> some View {
    Button { desk.toggle(target) } label: { label() }
      .buttonStyle(.plain)
      .accessibilityAddTraits(isPicked ? .isSelected : [])
  }
}
