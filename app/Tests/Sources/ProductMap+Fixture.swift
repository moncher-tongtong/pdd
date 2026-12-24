import PDDApi
@testable import PDD

extension ProductMap {
  /// 제품 하나에 기능이 차례로 이어진 맵이에요. 얕은 깊이에서는 제품군과 제품만 보여요.
  static func fixture(features: [String]) -> ProductMap {
    let line = MapShape.fixture(boxes: [], nodes: ["line:l"], bonds: [])
    let product = MapShape.fixture(boxes: ["line:l"], nodes: ["product:p"], bonds: [])
    let feature = MapShape.fixture(
      boxes: ["line:l", "product:p"],
      nodes: features,
      bonds: Array(zip(features, features.dropFirst())),
    )
    return ProductMap(
      title: "맵",
      lines: [],
      featureCount: features.count,
      products: [],
      features: features.map(Feature.fixture),
      outside: [],
      bonds: [],
      opened: .init(value1: .feature),
      shapes: .init(value1: .init(line: line, product: product, feature: feature)),
      roster: [],
    )
  }
}

extension Feature {
  static func fixture(id: String) -> Feature {
    Feature(
      id: id,
      label: "기능 \(id)",
      can: "",
      hypothesis: "",
      productLabel: "제품군 › 제품",
      state: .init(value1: .pass),
      flags: [],
      rules: [],
      incoming: [],
      outgoing: [],
      usedFlags: [],
      events: [],
      parts: [],
      tree: .init(value1: .init(bounds: .zero, nodes: [], branches: [], links: [])),
    )
  }
}

extension MapShape {
  static func fixture(
    boxes: [String],
    nodes: [String],
    bonds: [(String, String)],
  ) -> MapShape {
    MapShape(
      bounds: .zero,
      boxes: boxes.map { .init(card: .fixture(key: $0), head: .init(value1: .zero)) },
      nodes: nodes.map { .init(card: .fixture(key: $0), above: boxes) },
      bonds: bonds.enumerated().map { index, ends in
        BondLine(
          indices: [index],
          from: ends.0,
          to: ends.1,
          kind: .init(value1: .flow),
          points: [],
        )
      },
    )
  }
}

extension Card {
  fileprivate static func fixture(key: String) -> Card {
    Card(
      x: 0,
      y: 0,
      width: 0,
      height: 0,
      key: key,
      label: key,
      sort: .init(value1: .feature),
      note: "",
      _switch: false,
    )
  }
}

extension MapRect {
  static let zero: MapRect = .init(x: 0, y: 0, width: 0, height: 0)
}
