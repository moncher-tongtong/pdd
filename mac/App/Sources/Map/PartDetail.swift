import PDDApi
import SwiftUI

/// 고른 구성요소의 정의와 그 구성요소에 걸린 규칙, 결정이에요.
struct PartDetail: View {
  let part: Part
  let map: ProductMap

  private var decisions: [Components.Schemas.DecisionDto] {
    map.decisions.filter { $0.targets.contains(part.id) }
  }

  var body: some View {
    DetailHead(
      kicker: CardSort(rawValue: part.kind.value1.rawValue)?.label ?? "",
      title: part.label,
    )
    FlagChips(flags: part.flags ?? [])
    Text(part.summary).lineSpacing(3)
    ForEach(part.details ?? [], id: \.self) { Text($0).foregroundStyle(.secondary).lineSpacing(3) }
    RuleList(rules: map.rules.filter { $0.targets.contains(part.id) })
    if !decisions.isEmpty {
      DetailSection(title: "결정") {
        ForEach(decisions, id: \.id) { Text("\(Int($0.id)). \($0.label)") }
      }
    }
  }
}
