import PDDApi
import SwiftUI

struct DecisionRow: View {
  let decision: Decision

  var body: some View {
    HStack(alignment: .firstTextBaseline, spacing: 8) {
      Image(systemName: decision.kind == .ask ? "questionmark.bubble" : "doc.text")
        .foregroundStyle(decision.mine ? AnyShapeStyle(.tint) : AnyShapeStyle(.secondary))
        .frame(width: 20)
        .accessibilityHidden(true)
      VStack(alignment: .leading, spacing: 2) {
        Text(decision.label)
          .lineLimit(1)
          .fontWeight(decision.mine ? .semibold : .regular)
        Text(decision.ask?.question ?? decision.topic)
          .lineLimit(2)
          .font(.callout)
          .foregroundStyle(.secondary)
        HStack {
          Text(decision.state.label)
          Spacer()
          Text(decision.createdAt, format: .relative(presentation: .named))
        }
        .font(.caption)
        .foregroundStyle(.secondary)
      }
    }
    .padding(.vertical, 4)
    .accessibilityElement(children: .combine)
  }
}
