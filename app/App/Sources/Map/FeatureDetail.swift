import PDDApi
import SwiftUI

struct FeatureDetail: View {
  let feature: Feature
  let map: ProductMap
  let window: WindowDesk
  let project: ProjectDesk

  var body: some View {
    let desk = project.map
    VStack(alignment: .leading, spacing: 10) {
      DetailHead(kicker: desk.place(.product, feature.product)?.label ?? "", title: feature.label)
      HStack(spacing: 6) {
        RuleGlyph(state: feature.state.value1)
        Text(feature.state.value1.label)
      }
      FlagChips(flags: feature.flags)
      Text(feature.can).lineSpacing(3)
    }
    DetailSection(title: "가설") { Text(feature.hypothesis).lineSpacing(3) }
    PlacePlans(place: desk.place(.feature, feature.id), window: window, project: project)
    RuleList(rules: map.rules(feature.rules))
    BondEnds(id: feature.id, map: map, desk: desk)
    SignalList(
      title: "원격 플래그",
      signals: map.flags.filter { $0.features.contains(feature.id) },
      notes: desk.flags.value?.notes ?? desk.flags.problem.map { [$0] },
    ) { flag in
      if let reading = desk.flags.value?.flags.first(where: { $0.key == flag.key }) {
        FlagStateChip(state: reading.state.value1)
      }
    }
    SignalList(
      title: "이벤트",
      signals: map.events.filter { $0.features.contains(feature.id) },
      notes: desk.metrics.value?.notes ?? desk.metrics.problem.map { [$0] },
    ) { event in
      if let reading = desk.metrics.value?.events.first(where: { $0.key == event.key }) {
        MetricLine(metrics: reading.metrics)
      }
    }
  }
}
