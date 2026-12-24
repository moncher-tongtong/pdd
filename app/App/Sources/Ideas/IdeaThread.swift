import PDDApi
import SwiftUI

/// 아이디어가 올라온 뒤에 나온 의견을 차례로 이어요.
struct IdeaThread: View {
  let idea: Idea
  let desk: IdeaDesk

  var body: some View {
    VStack(alignment: .leading, spacing: 0) {
      Text("의견").font(.headline).padding(.bottom, 14)
      ThreadKnot(name: idea.author, isLast: idea.opinions.isEmpty && idea.confirmedBy == nil) {
        ThreadHead(name: idea.author, deed: "올렸어요", at: idea.createdAt)
      }
      ForEach(idea.opinions, id: \.id) { opinion in
        ThreadKnot(
          name: opinion.author,
          isLast: opinion.id == idea.opinions.last?.id && idea.confirmedBy == nil,
        ) {
          OpinionView(opinion: opinion, idea: idea, desk: desk)
        }
      }
      if let name = idea.confirmedBy {
        ThreadKnot(name: name, isLast: true) {
          ThreadHead(name: name, deed: "컨펌했어요")
        }
      }
      RefusalLabel(reason: desk.refusal(of: .choose, on: idea.id)).padding(.top, 12)
    }
  }
}
