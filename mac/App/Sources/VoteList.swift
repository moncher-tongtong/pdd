import PDDApi
import SwiftUI

/// 누가 무엇이라고 결정했는지 보여 줘요.
struct VoteList: View {
  let votes: [Decision.Vote]

  var body: some View {
    ForEach(votes, id: \.member) { vote in
      VStack(alignment: .leading, spacing: 2) {
        HStack {
          Text(vote.name).fontWeight(.semibold)
          Text(vote.roles, format: .list(type: .and)).foregroundStyle(.secondary)
        }
        Text(vote.note ?? "확정함")
      }
    }
  }
}
