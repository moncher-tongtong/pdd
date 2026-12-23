import PDDApi
import SwiftUI

/// 한 사람이 내린 결정이에요. 적은 말이 있으면 아래에 붙여요.
struct ActivityVote: View {
  let vote: Decision.Vote

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      HStack(spacing: 8) {
        Avatar(name: vote.name)
        Text(vote.name).fontWeight(.medium)
        Text(vote.approve ? "확정했어요" : "돌려보냈어요").foregroundStyle(.secondary)
        Text(Date(timeIntervalSince1970: vote.createdAt), format: .relative(presentation: .numeric))
          .foregroundStyle(.tertiary)
      }
      .font(.callout)
      if let note = vote.note {
        Text(note)
          .lineSpacing(3)
          .frame(maxWidth: .infinity, alignment: .leading)
          .padding(12)
          .background(Theme.raised, in: .rect(cornerRadius: 8))
          .overlay { RoundedRectangle(cornerRadius: 8).strokeBorder(Theme.hairline) }
          .padding(.leading, 26)
      }
    }
  }
}
