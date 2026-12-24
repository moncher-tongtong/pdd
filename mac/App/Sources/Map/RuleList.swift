import PDDApi
import SwiftUI

/// 규칙을 지켜지는지와 함께 적어요. 없으면 아무것도 보이지 않아요.
struct RuleList: View {
  let rules: [Rule]

  var body: some View {
    if !rules.isEmpty {
      DetailSection(title: "규칙") {
        ForEach(rules, id: \.id) { rule in
          HStack(alignment: .firstTextBaseline, spacing: 8) {
            RuleGlyph(state: rule.state.value1).glyphColumn(width: 14)
            Text(rule.text).lineSpacing(2)
          }
        }
      }
    }
  }
}
