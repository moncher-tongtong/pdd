import PDDApi
import SwiftUI

/// 결정한 사람과 그때 맡던 역할, 정한 답이에요. 지금은 따르지 않는 결정이면 이유를 붙이고 흐리게 해요.
struct RequestRecordRow: View {
  let record: RequestRecord
  @Fitted private var faceSize = 18

  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      HStack(spacing: 8) {
        Avatar(name: record.name)
        ThreadHead(name: record.name, deed: record.deed, at: record.createdAt)
      }
      VStack(alignment: .leading, spacing: 4) {
        if !record.roles.isEmpty {
          Text(record.roles.joined(separator: ", ")).foregroundStyle(.secondary)
        }
        if let question = record.question {
          Text(question).foregroundStyle(.secondary)
        }
        if let note = record.note {
          Text(note)
        }
        if let outdated = record.outdated {
          Text(outdated).foregroundStyle(Theme.returned)
        }
      }
      .font(.callout)
      .padding(.leading, faceSize + 8)
    }
    .opacity(record.outdated == nil ? 1 : 0.7)
    .accessibilityElement(children: .combine)
  }
}
