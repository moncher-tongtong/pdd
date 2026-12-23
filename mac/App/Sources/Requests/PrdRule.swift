import PDDApi
import SwiftUI

/// 꼭 지켜야 하는 규칙과 그것을 확인하는 방법이에요.
struct PrdRule: View {
  let rule: Components.Schemas.PrdRuleDto

  var body: some View {
    WrapRow {
      Text(rule.text).frame(minWidth: 200, maxWidth: .infinity, alignment: .leading)
      Label(rule.check.value1.label, systemImage: rule.check.value1.symbol)
        .font(.subheadline)
        .foregroundStyle(rule.check.value1 == .screen ? Theme.waiting : Theme.secondary)
        .fixedSize()
    }
    .accessibilityElement(children: .combine)
  }
}
