import PDDApi
import SwiftUI

struct DecisionRow: View {
  let decision: Decision

  var body: some View {
    HStack(alignment: .top, spacing: 9) {
      StatusGlyph(decision)
        .padding(.top, 1.5)
      VStack(alignment: .leading, spacing: 4) {
        HStack(alignment: .firstTextBaseline) {
          Text(decision.label).fontWeight(.medium)
          Spacer(minLength: 8)
          Text(decision.createdAt, format: .relative(presentation: .numeric, unitsStyle: .narrow))
            .font(.subheadline)
            .foregroundStyle(.tertiary)
        }
        Group {
          if let doing = decision.doing {
            BusyNote(text: doing)
          } else {
            Text(decision.ask?.question ?? decision.topic).foregroundStyle(.secondary)
          }
        }
        .font(.callout)
      }
      .lineLimit(1)
    }
    .frame(height: 44)
    .accessibilityElement(children: .combine)
  }
}
