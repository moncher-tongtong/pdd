import SwiftUI

/// 결정이 올라온 뒤 누가 무엇을 했는지 차례로 보여 줘요.
struct Activity: View {
  let decision: Decision

  var body: some View {
    VStack(alignment: .leading, spacing: 14) {
      Divider().overlay(Theme.hairline)
      Text("활동").font(.headline)
      HStack(spacing: 8) {
        Image(systemName: "sparkle").font(.caption).glyphColumn(width: 18)
          .foregroundStyle(.secondary)
          .accessibilityHidden(true)
        Text("결정할 일에 추가됐어요")
        AgoText(date: decision.createdAt)
      }
      .font(.callout)
      .foregroundStyle(.secondary)
      ForEach(decision.votes, id: \.member) { ActivityVote(vote: $0, kind: decision.kind) }
    }
  }
}
