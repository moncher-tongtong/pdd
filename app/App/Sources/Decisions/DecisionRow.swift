import SwiftUI

struct DecisionRow: View {
  let decision: Decision
  /// 프로젝트를 여럿 오갈 때만 있어요.
  let projectName: String?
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
        NameRow {
          if let projectName {
            Text(projectName).foregroundStyle(.secondary)
          }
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
