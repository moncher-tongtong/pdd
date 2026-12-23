import PDDApi

/// 서버가 계산한 맵이에요. 그릴 자리까지 정해져 있어서 앱은 그리기만 해요.
typealias ProductMap = Components.Schemas.MapViewDto
typealias Charted = Components.Schemas.ChartedDto
typealias Feature = Components.Schemas.FeatureViewDto
typealias Part = Components.Schemas.PartDto
typealias Bond = Components.Schemas.BondDto
typealias BondLine = Components.Schemas.BondLineDto
typealias Rule = Components.Schemas.RuleViewDto
typealias Signal = Components.Schemas.SignalViewDto
typealias RuleState = Components.Schemas.State
typealias Card = Components.Schemas.CardDto
typealias CardSort = Components.Schemas.NodeSort
typealias Level = Components.Schemas.Level
typealias MapShape = Components.Schemas.MapShapeDto
typealias TreeShape = Components.Schemas.TreeShapeDto
typealias MapPoint = Components.Schemas.PointDto
typealias MapRect = Components.Schemas.RectDto
typealias MapPlaceKind = Components.Schemas.MapPlaceKind
typealias FlagState = Components.Schemas.FlagState

extension ProductMap {
  func shape(at level: Level) -> MapShape {
    switch level {
    case .line: shapes.value1.line
    case .product: shapes.value1.product
    case .feature: shapes.value1.feature
    }
  }

  /// 기능이나 바깥의 이름이에요.
  func label(of id: String) -> String? {
    features.first { $0.id == id }?.label ?? outside.first { $0.id == id }?.label
  }

  func rules(_ ids: [String]) -> [Rule] {
    ids.compactMap { id in rules.first { $0.id == id } }
  }
}

extension MapShape {
  /// 노드와 묶음의 key로 찾는 이름이에요.
  var names: [String: String] {
    .init(uniqueKeysWithValues: (boxes.map(\.card) + nodes.map(\.card)).map { ($0.key, $0.label) })
  }

  func holds(_ target: MapTarget) -> Bool {
    switch target {
    case .node(let key):
      nodes.contains { $0.card.key == key } || boxes.contains { $0.card.key == key }
    case .bond(let indices):
      bonds.contains { $0.indices == indices }
    }
  }
}

extension BondLine {
  /// 화면을 읽어 주는 기능에 쓰는 이름이에요.
  func spoken(with names: [String: String]) -> String {
    let ends = [from, to].compactMap { names[$0] }.joined(separator: " → ")
    return ["\(LinkSort(kind.value1).label) \(ends)", state?.value1.label]
      .compactMap(\.self)
      .joined(separator: ", ")
  }
}
