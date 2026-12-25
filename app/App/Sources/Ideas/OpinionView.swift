import PDDApi
import SwiftUI

/// 한 사람의 의견이에요. 뺀 의견은 흐리게 남고 PRD로 넘어가지 않아요.
struct OpinionView: View {
  let opinion: IdeaDesk.Opinion
  let idea: Idea
  let desk: IdeaDesk

  private var isBusy: Bool {
    desk.errand.running == .init(id: idea.id, action: .choose, opinion: opinion.id)
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 5) {
      HStack(spacing: 8) {
        ThreadHead(
          name: opinion.author,
          deed: opinion.dropped ? "제외한 의견" : "",
          at: opinion.createdAt,
        )
        Spacer()
        if idea.allows(.choose) {
          Button { Task { await desk.toggle(opinion, on: idea.id) } } label: {
            BusyLabel(title: opinion.dropped ? "다시 포함하기" : "제외하기", isBusy: isBusy)
          }
          .buttonStyle(.touch(.plain))
          .font(.callout)
          .foregroundStyle(.secondary)
          .disabled(desk.errand.running != nil)
          .help(opinion.dropped ? "다시 포함하면 PRD를 쓸 때 AI에게 전달해요" : "제외하면 PRD를 쓸 때 AI에게 전달하지 않아요")
        }
      }
      Text(opinion.text).lineSpacing(4).foregroundStyle(opinion.dropped ? .secondary : .primary)
    }
  }
}
