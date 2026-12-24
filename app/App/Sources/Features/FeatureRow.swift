import PDDApi
import SwiftUI

struct FeatureRow: View {
  let entry: FeatureEntry
  /// 제품 하나만 추려 보면 줄마다 제품을 적지 않아요.
  let showsProduct: Bool

  var body: some View {
    ListLine {
      RuleGlyph(state: entry.state).glyphColumn()
    } title: {
      Text(entry.feature.label)
    } note: {
      Text(entry.feature.text).foregroundStyle(.secondary)
    } details: {
      WideOnly { FlagChips(flags: entry.feature.flags) }
      if showsProduct {
        Chip(text: entry.feature.product.label, symbol: "shippingbox")
      }
    } tail: {
      Text(entry.feature.ruleCount == 0 ? "" : "규칙 \(entry.feature.ruleCount)개")
        .font(.subheadline)
        .foregroundStyle(.secondary)
        .monospacedDigit()
        .tailColumn(width: 60)
    }
    .accessibilityElement(children: .combine)
  }
}
