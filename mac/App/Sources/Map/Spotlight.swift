import PDDApi

/// 고르거나 가리킨 것과 이어져서 함께 짚어 줄 것이에요.
struct Spotlight: Equatable {
  let nodes: Set<String>
  let bonds: Set<[Int]>
}

extension Spotlight {
  init(on target: MapTarget, in shape: MapShape) {
    // 묶음을 비추면 그 안의 노드를 모두 비춘 것으로 봐요.
    let held: Set<String> =
      if case .node(let key) = target {
        Set(shape.nodes.filter { $0.card.key == key || $0.above.contains(key) }.map(\.card.key))
      } else {
        []
      }
    let lit = shape.bonds.filter { bond in
      target == .bond(bond.indices) || held.contains(bond.from) || held.contains(bond.to)
    }
    nodes = held.union(lit.flatMap { [$0.from, $0.to] })
    bonds = Set(lit.map(\.indices))
  }
}
