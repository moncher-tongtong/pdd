import PDDApi
import SwiftUI

struct FeatureRow: View {
  let entry: FeatureEntry
  /// 제품 하나만 추려 보면 줄마다 제품을 적지 않아요.
  let showsProduct: Bool

  var body: some View {
    HStack(spacing: 10) {
      RuleGlyph(state: entry.state).frame(width: 16)
      Text(entry.feature.label).layoutPriority(1)
      Text(entry.feature.text).font(.callout).foregroundStyle(.secondary)
      Spacer(minLength: 12)
      FlagChips(flags: entry.feature.flags)
      if showsProduct {
        Chip(text: entry.feature.product.label, symbol: "shippingbox")
      }
      Text(entry.feature.ruleCount == 0 ? "" : "규칙 \(entry.feature.ruleCount)개")
        .font(.subheadline)
        .foregroundStyle(.secondary)
        .monospacedDigit()
        .frame(width: 60, alignment: .trailing)
    }
    .accessibilityElement(children: .combine)
  }
}
