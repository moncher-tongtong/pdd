import PDDApi
import SwiftUI

struct DecisionRow: View {
  let decision: Decision

  var body: some View {
    HStack(alignment: .top, spacing: 9) {
      StatusGlyph(state: decision.state, progress: decision.progress)
        .padding(.top, 1.5)
      VStack(alignment: .leading, spacing: 3) {
        HStack(alignment: .firstTextBaseline) {
          Text(decision.label).fontWeight(.medium)
          Spacer(minLength: 8)
          Text(decision.createdAt, format: .relative(presentation: .numeric, unitsStyle: .narrow))
            .font(.subheadline)
            .foregroundStyle(.tertiary)
        }
        Text(decision.ask?.question ?? decision.topic)
          .font(.callout)
          .foregroundStyle(.secondary)
      }
      .lineLimit(1)
    }
    .padding(.vertical, 4)
    .accessibilityElement(children: .combine)
  }
}
