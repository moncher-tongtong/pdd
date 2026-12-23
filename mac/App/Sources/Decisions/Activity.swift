import PDDApi
import SwiftUI

/// 결정이 올라온 뒤 누가 무엇을 했는지 차례로 보여 줘요.
struct Activity: View {
  let createdAt: Date
  let votes: [Decision.Vote]

  var body: some View {
    VStack(alignment: .leading, spacing: 14) {
      Divider().overlay(Theme.hairline)
      Text("활동").font(.headline)
      HStack(spacing: 8) {
        Image(systemName: "sparkle").font(.caption).frame(width: 18).foregroundStyle(.secondary)
          .accessibilityHidden(true)
        Text("AI가 올렸어요")
        Text(createdAt, format: .relative(presentation: .numeric)).foregroundStyle(.tertiary)
      }
      .font(.callout)
      .foregroundStyle(.secondary)
      ForEach(votes, id: \.member) { ActivityVote(vote: $0) }
    }
  }
}
