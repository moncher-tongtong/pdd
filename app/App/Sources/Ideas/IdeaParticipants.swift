import PDDApi
import SwiftUI

/// 함께하는 사람들이에요. 여기서 참여하거나 그만둬요.
struct IdeaParticipants: View {
  let idea: Idea
  let desk: IdeaDesk

  var body: some View {
    let running = desk.errand.running?.action
    PropertyGroup(title: "참여자 \(idea.participants.count)명") {
      ForEach(idea.participants, id: \.self) { name in
        PropertyLine(title: "참여자", value: name, showsTitle: false) { Avatar(name: name) }
      }
      Group {
        if idea.allows(.join) {
          PropertyButton(title: "참여하기", symbol: "plus", isBusy: running == .join) {
            await desk.join(idea.id)
          }
        }
        if idea.allows(.leave) {
          PropertyButton(title: "참여 그만하기", symbol: "minus", isBusy: running == .leave) {
            await desk.leave(idea.id)
          }
        }
      }
      .disabled(running != nil)
      RefusalLabel(reason: desk.refusal(of: .join, on: idea.id) ?? desk.refusal(
        of: .leave,
        on: idea.id,
      ))
      .font(.subheadline)
      .padding(.horizontal, 8)
    }
  }
}
