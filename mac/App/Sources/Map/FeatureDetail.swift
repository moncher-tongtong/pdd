import PDDApi
import SwiftUI

struct FeatureDetail: View {
  let feature: Feature
  let map: ProductMap
  let desk: MapDesk

  /// 제품군과 제품의 이름이에요.
  private var place: String {
    let product = map.products.first { $0.id == feature.product }
    let line = map.lines.first { $0.id == product?.line }
    return [line?.label, product?.label].compactMap(\.self).joined(separator: " › ")
  }

  var body: some View {
    DetailHead(kicker: place, title: feature.label)
    HStack(spacing: 6) {
      RuleGlyph(state: feature.state.value1)
      Text(feature.state.value1.label)
    }
    FlagChips(flags: feature.flags)
    Text(feature.can).lineSpacing(3)
    DetailSection(title: "가설") { Text(feature.hypothesis).lineSpacing(3) }
    RuleList(rules: map.rules(feature.rules))
    BondEnds(id: feature.id, map: map, desk: desk)
    SignalList(title: "원격 플래그", signals: map.flags.filter { $0.features.contains(feature.id) })
    SignalList(title: "이벤트", signals: map.events.filter { $0.features.contains(feature.id) })
  }
}
