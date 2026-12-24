import PDDApi
import SwiftUI

/// 노드나 묶음 하나의 정의예요.
struct NodeDetail: View {
  let key: String
  let map: ProductMap
  let workspace: Workspace

  var body: some View {
    if let feature = map.features.first(where: { $0.id == key }) {
      FeatureDetail(feature: feature, map: map, workspace: workspace)
    } else if let outside = map.outside.first(where: { $0.id == key }) {
      DetailHead(kicker: CardSort.external.label, title: outside.label)
      Text(outside.summary).lineSpacing(3)
      RuleList(rules: map.rules(outside.rules))
      BondEnds(id: outside.id, map: map, desk: workspace.map)
    } else if let line = map.lines.first(where: { "line:\($0.id)" == key }) {
      DetailHead(kicker: Level.line.label, title: line.label)
      DetailSection(title: "목적") { Text(line.goal).lineSpacing(3) }
      PlacePlans(place: workspace.map.place(.line, line.id), workspace: workspace)
    } else if let product = map.products.first(where: { "product:\($0.id)" == key }) {
      DetailHead(kicker: Level.product.label, title: product.label)
      DetailSection(title: "푸는 문제") { Text(product.problem).lineSpacing(3) }
      FlagChips(flags: product.flags)
      PlacePlans(place: workspace.map.place(.product, product.id), workspace: workspace)
    }
  }
}
