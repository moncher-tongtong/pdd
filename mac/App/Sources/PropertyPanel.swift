import PDDApi
import SwiftUI

/// 본문을 읽지 않아도 알 수 있어야 하는 것을 모아 둬요.
struct PropertyPanel: View {
  let decision: Decision

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 16) {
        PropertyRow(title: "상태") {
          StatusGlyph(state: decision.state, progress: decision.progress)
          Text(decision.state.label)
        }
        PropertyRow(title: "종류") {
          Image(systemName: decision.kind == .ask ? "questionmark.bubble" : "doc.text")
            .foregroundStyle(.secondary)
            .accessibilityHidden(true)
          Text(decision.topic)
        }
        if !decision.needs.isEmpty {
          PropertyRow(title: "결정할 사람") {
            VStack(alignment: .leading, spacing: 6) {
              ForEach(decision.needs, id: \.label) { need in
                HStack(spacing: 6) {
                  Avatar(name: need.label)
                  Text(need.label)
                  Text("\(need.done, format: .number)/\(need.count, format: .number)")
                    .foregroundStyle(.tertiary)
                    .monospacedDigit()
                }
              }
            }
          }
        }
        if let product = decision.prd?.product {
          PropertyRow(title: "제품") {
            Text(
              [decision.prd?.line?.label, product.label].compactMap(\.self)
                .joined(separator: " › ")
            )
          }
        }
        PropertyRow(title: "올라온 때") {
          Text(decision.createdAt, format: .dateTime.month().day().hour().minute())
        }
      }
      .frame(maxWidth: .infinity, alignment: .leading)
      .padding(14)
      .background(Theme.raised, in: .rect(cornerRadius: 10))
      .overlay { RoundedRectangle(cornerRadius: 10).strokeBorder(Theme.hairline) }
      .padding(.vertical, 24)
      .padding(.trailing, 16)
    }
  }
}
