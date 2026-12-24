import PDDApi
import SwiftUI

struct DecisionRow: View {
  let decision: Decision
  @Environment(\.dynamicTypeSize) private var typeSize

  var body: some View {
    let isHuge = typeSize.isAccessibilitySize
    HStack(alignment: .top, spacing: 9) {
      StatusGlyph(decision)
        .padding(.top, 1.5)
      VStack(alignment: .leading, spacing: 4) {
        HStack(alignment: .firstTextBaseline) {
          Text(decision.label).fontWeight(.medium)
          if !isHuge {
            Spacer(minLength: 8)
            when
          }
        }
        Group {
          if let doing = decision.doing {
            BusyNote(text: doing)
          } else {
            Text(decision.ask?.question ?? decision.topic).foregroundStyle(.secondary)
          }
        }
        .font(.callout)
        if isHuge {
          when
        }
      }
      .lineLimit(isHuge ? 3 : 1)
    }
    .frame(minHeight: 44)
    .accessibilityElement(children: .combine)
  }

  private var when: some View {
    AgoText(date: decision.createdAt).font(.subheadline)
  }
}
