import PDDApi
import SwiftUI

/// 화면으로 확인할 규칙을 찍은 화면과 함께 하나씩 짚어 보게 해요.
struct ScreenRules: View {
  let rules: [Components.Schemas.ScreenRuleDto]
  let desk: BuildDesk
  /// 이보다 길면 안에서 스크롤해요. 없으면 다 펼쳐요.
  var maxHeight: CGFloat?
  @State private var seen: Set<String> = []

  var body: some View {
    VStack(alignment: .leading, spacing: 10) {
      HStack {
        Text("화면이 아래 규칙대로인지 확인하고 체크해 주세요.")
        Spacer()
        Text("\(seen.count) / \(rules.count)").monospacedDigit()
      }
      .font(.callout)
      .foregroundStyle(.secondary)
      if let maxHeight {
        ViewThatFits(in: .vertical) {
          rows
          ScrollView { rows }
        }
        .frame(maxHeight: maxHeight)
      } else {
        rows
      }
    }
    .padding(14)
    .raisedBox()
    .task(id: rules) { await desk.loadShots(of: rules) }
  }

  private var rows: some View {
    VStack(alignment: .leading, spacing: 14) {
      ForEach(rules, id: \.id) { rule in
        ScreenRuleRow(rule: rule, shot: desk.shots[rule.id], isSeen: Binding {
          seen.contains(rule.id)
        } set: { isSeen in
          if isSeen {
            seen.insert(rule.id)
          } else {
            seen.remove(rule.id)
          }
        })
      }
    }
  }
}
