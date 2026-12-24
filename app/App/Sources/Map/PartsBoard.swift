import PDDApi
import SwiftUI

/// 기능 하나를 열어 구성요소를 가지로 보여 줘요. 비추는 구성요소와 이어진 연결만 보여요.
struct PartsBoard: View {
  let tree: TreeShape
  let desk: MapDesk

  var body: some View {
    let lit = desk.part?.id ?? desk.hoveredPart
    let touching = tree.links.filter { $0.from == lit || $0.to == lit }
    let near = Set(touching.flatMap { [$0.from, $0.to] } + [lit].compactMap(\.self))
    let focus = tree.nodes.first { $0.key == desk.part?.id }?.rect
    Board(bounds: tree.bounds, focus: focus, clear: { desk.part.map { desk.togglePart($0.id) } }) {
      ForEach(tree.branches, id: \.key) { branch in
        LinkPath(points: branch.points.map(\.point)).stroke(Theme.edge, lineWidth: 1.5)
      }
      ForEach(desk.showsAllLinks ? tree.links : touching, id: \.self) { link in
        LinkLine(
          sort: LinkSort(link.kind.value1),
          points: link.points.map(\.point),
          color: touching.contains(link) ? Theme.accent : Theme.wire,
        )
      }
      ForEach(tree.nodes.prefix(1), id: \.key) { root in
        CardFace(card: root, isPicked: false, isLit: false).placed(at: root.rect)
      }
      ForEach(tree.nodes.dropFirst(), id: \.key) { card in
        Button { desk.togglePart(card.key) } label: {
          CardFace(
            card: card,
            isPicked: desk.part?.id == card.key,
            isLit: near.contains(card.key),
          )
        }
        .buttonStyle(.plain)
        .accessibilityAddTraits(desk.part?.id == card.key ? .isSelected : [])
        .onHover { desk.hoveredPart = $0 ? card.key : nil }
        .placed(at: card.rect)
        .opacity(desk.part == nil || near.contains(card.key) ? 1 : 0.35)
      }
    }
    .animation(.easeOut(duration: 0.12), value: lit)
  }
}
