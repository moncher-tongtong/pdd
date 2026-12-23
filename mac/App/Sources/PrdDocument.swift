import PDDApi
import SwiftUI

/// PRD의 칸을 차례로 보여 줘요. 비어 있는 칸은 보이지 않아요.
struct PrdDocument: View {
  let prd: Prd

  var body: some View {
    VStack(alignment: .leading, spacing: 22) {
      if let product = prd.product {
        PrdSection(
          title: "제품",
          lines: [[prd.line?.label, product.label].compactMap(\.self).joined(separator: " › ")],
        )
      }
      PrdSection(title: "할 수 있게 되는 일", lines: [prd.can].compactMap(\.self))
      PrdSection(title: "가설", lines: [prd.hypothesis].compactMap(\.self))
      PrdSection(title: "규칙", items: prd.rules) { rule in
        HStack(alignment: .firstTextBaseline) {
          Text(rule.text)
          Spacer(minLength: 16)
          Text(rule.check.value1 == .test ? "테스트로 확인" : "화면으로 확인")
            .font(.callout)
            .foregroundStyle(.secondary)
        }
      }
      PrdSection(title: "화면", items: prd.screens) { screen in
        VStack(alignment: .leading, spacing: 2) {
          Text(screen.label).fontWeight(.medium)
          Text(screen.place)
          ForEach(screen.states, id: \.self) { Text($0).foregroundStyle(.secondary) }
        }
      }
      PrdSection(title: "이번에 하지 않는 것", lines: prd.excluded)
      PrdSection(title: "셀 행동", lines: prd.events)
      if prd.events.isEmpty {
        PrdSection(title: "셀 것이 없는 까닭", lines: [prd.uncounted].compactMap(\.self))
      }
      PrdSection(title: "정한 것", items: prd.decided) {
        PrdAnswer(question: $0.question, answer: $0.answer)
      }
      PrdSection(title: "결정할 일에서 정한 것", items: prd.asks.filter { $0.answer != nil }) {
        PrdAnswer(question: $0.question, answer: $0.answer ?? "")
      }
    }
  }
}
