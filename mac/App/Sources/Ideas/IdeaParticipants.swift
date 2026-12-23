import PDDApi
import SwiftUI

/// 함께하는 사람들이에요. 여기서 참여하거나 그만둬요.
struct IdeaParticipants: View {
  let idea: Idea
  let desk: IdeaDesk

  var body: some View {
    VStack(alignment: .leading, spacing: 2) {
      Text("참여자 \(idea.participants.count)명")
        .font(.callout)
        .foregroundStyle(.secondary)
        .padding(.horizontal, 8)
        .padding(.bottom, 4)
      ForEach(idea.participants, id: \.self) { name in
        PropertyLine(title: "참여자", value: name) { Avatar(name: name) }
      }
      if idea.allows(.join) {
        button("참여하기", symbol: "plus", for: .join) { await desk.join(idea.id) }
      } else if idea.allows(.leave) {
        button("참여 그만하기", symbol: "minus", for: .leave) { await desk.leave(idea.id) }
      }
    }
  }

  private func button(
    _ title: String,
    symbol: String,
    for action: IdeaDesk.Action,
    _ perform: @escaping () async -> Void,
  ) -> some View {
    VStack(alignment: .leading, spacing: 6) {
      Button { Task { await perform() } } label: {
        HStack(spacing: 10) {
          Image(systemName: symbol).frame(width: 18).accessibilityHidden(true)
          BusyLabel(title: title, isBusy: desk.errand.running?.action == action)
        }
      }
      .buttonStyle(.quietRow(isSelected: false))
      .disabled(desk.errand.running != nil)
      RefusalLabel(reason: desk.refusal(of: action, on: idea.id)).padding(.horizontal, 8)
    }
  }
}
