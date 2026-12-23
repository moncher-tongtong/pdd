import PDDApi
import SwiftUI

struct FeatureRow: View {
  let entry: FeatureEntry

  var body: some View {
    HStack(spacing: 10) {
      RuleGlyph(state: entry.state).frame(width: 16)
      Text(entry.feature.label).layoutPriority(1)
      Text(entry.feature.text).font(.callout).foregroundStyle(.tertiary)
      Spacer(minLength: 12)
      FlagChips(flags: entry.feature.flags)
      Chip(text: entry.feature.product.label, symbol: "shippingbox")
      Text("규칙 \(entry.feature.ruleCount)개")
        .font(.subheadline)
        .foregroundStyle(.tertiary)
        .monospacedDigit()
        .frame(width: 60, alignment: .trailing)
    }
    .accessibilityElement(children: .combine)
  }
}
