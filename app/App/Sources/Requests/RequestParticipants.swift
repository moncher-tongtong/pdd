import PDDApi
import SwiftUI

/// PRD를 함께 확정하는 사람이에요. 확정하기 전까지 참여하거나 그만둬요.
struct RequestParticipants: View {
  let request: Request
  let window: WindowDesk
  let project: ProjectDesk

  var body: some View {
    let errand = project.requestDesk.errand(on: request.id)
    PropertyGroup(title: "참여자 \(request.participants.count)명") {
      ForEach(request.participants, id: \.self) { name in
        PropertyLine(title: "참여자", value: name, showsTitle: false) { Avatar(name: name) }
      }
      Group {
        if request.action(.join) != nil {
          PropertyButton(title: "참여하기", symbol: "plus", isBusy: errand.running == .join) {
            await errand.join(request, of: project, in: window)
          }
        }
        if request.action(.leave) != nil {
          PropertyButton(title: "참여 그만하기", symbol: "minus", isBusy: errand.running == .leave) {
            await errand.leave(request, of: project, in: window)
          }
        }
      }
      .disabled(errand.running != nil)
      RefusalLabel(reason: errand.refusal(of: .join) ?? errand.refusal(of: .leave))
        .font(.subheadline)
        .padding(.horizontal, 8)
    }
  }
}
