import PDDApi
import SwiftUI

/// 꼭 지켜야 하는 규칙과 그것을 확인하는 방법이에요.
struct PrdRule: View {
  let rule: Components.Schemas.PrdRuleDto

  var body: some View {
    HStack(alignment: .firstTextBaseline, spacing: 12) {
      Text(rule.text).frame(maxWidth: .infinity, alignment: .leading)
      Label(rule.check.value1.label, systemImage: rule.check.value1.symbol)
        .font(.subheadline)
        .foregroundStyle(rule.check.value1 == .screen ? Theme.waiting : .secondary)
        .fixedSize()
    }
    .accessibilityElement(children: .combine)
  }
}
