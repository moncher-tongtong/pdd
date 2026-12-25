import PDDApi
import SwiftUI

/// 노드나 묶음 하나의 정의예요.
struct NodeDetail: View {
  let key: String
  let map: ProductMap
  let window: WindowDesk
  let project: ProjectDesk

  var body: some View {
    if let feature = map.features.first(where: { $0.id == key }) {
      FeatureDetail(feature: feature, window: window, project: project)
    } else if let outside = map.outside.first(where: { $0.id == key }) {
      DetailHead(kicker: CardSort.external.label, title: outside.label)
      Text(outside.summary).lineSpacing(3)
      RuleList(rules: outside.rules)
      BondEnds(incoming: outside.incoming, outgoing: outside.outgoing, desk: project.map)
    } else if let line = map.lines.first(where: { MapPlaceKind.line.key(of: $0.id) == key }) {
      DetailHead(kicker: Level.line.label, title: line.label)
      DetailSection(title: "목적") { Text(line.goal).lineSpacing(3) }
      PlacePlans(place: project.map.place(.line, line.id), window: window, project: project)
    } else if
      let product = map.products
        .first(where: { MapPlaceKind.product.key(of: $0.id) == key })
    {
      DetailHead(kicker: Level.product.label, title: product.label)
      DetailSection(title: "해결하는 문제") { Text(product.problem).lineSpacing(3) }
      FlagChips(flags: product.flags)
      PlacePlans(place: project.map.place(.product, product.id), window: window, project: project)
    }
  }
}
