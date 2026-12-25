import SwiftUI

/// 한 사람이 내린 결정이에요. 적은 말이 있으면 아래에 붙여요.
struct ActivityVote: View {
  let vote: Decision.Vote
  let kind: Decision.Kind
  @Fitted private var faceSize = 18

  var body: some View {
    VStack(alignment: .leading, spacing: 8) {
      HStack(spacing: 8) {
        Avatar(name: vote.name)
        ThreadHead(
          name: vote.name,
          deed: vote.approve ? kind.approved : kind.gaveBack,
          at: vote.createdAt,
        )
      }
      if let note = vote.note {
        Text(note)
          .lineSpacing(3)
          .frame(maxWidth: .infinity, alignment: .leading)
          .padding(12)
          .raisedBox(cornerRadius: 8)
          .padding(.leading, faceSize + 8)
      }
    }
  }
}
