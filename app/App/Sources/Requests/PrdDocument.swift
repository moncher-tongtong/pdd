import PDDApi
import SwiftUI

/// PRD의 칸을 차례로 보여 줘요. 비어 있는 칸은 보이지 않아요.
struct PrdDocument: View {
  let prd: Prd

  var body: some View {
    VStack(alignment: .leading, spacing: 30) {
      PrdSection(.can, items: [prd.can].compactMap(\.self)) {
        Text($0).font(.title2)
      }
      PrdSection(.hypothesis, items: [prd.hypothesis].compactMap(\.self)) { Text($0) }
      PrdSection(.rules, items: prd.rules) { rule in
        PrdRule(rule: rule)
        if rule != prd.rules.last {
          Theme.hairline.frame(height: 1)
        }
      }
      PrdSection(.screens, items: prd.screens) { PrdScreen(screen: $0) }
      PrdSection(.excluded, items: prd.excluded) {
        PrdLine(text: $0, symbol: "minus").foregroundStyle(.secondary)
      }
      PrdSection(.events, items: prd.events) {
        PrdLine(text: $0, symbol: "cursorarrow.click")
      }
      if prd.events.isEmpty {
        PrdSection(.uncounted, items: [prd.uncounted].compactMap(\.self)) { Text($0) }
      }
      PrdSection(.decided, items: prd.decided) {
        PrdAnswer(question: $0.question, answer: $0.answer, color: Theme.edge)
      }
      PrdSection(.answered, items: prd.asks.filter { $0.answer != nil }) { ask in
        if let answer = ask.answer {
          PrdAnswer(question: ask.question, answer: answer, color: Theme.accent)
        }
      }
    }
    .font(.title3)
    .lineSpacing(4)
  }
}
