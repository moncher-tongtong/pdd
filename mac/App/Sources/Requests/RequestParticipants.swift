import PDDApi
import SwiftUI

/// PRD를 함께 확정하는 사람이에요. 확정하기 전까지 참여하거나 그만둬요.
struct RequestParticipants: View {
  let request: Request
  let workspace: Workspace
  @State private var errand: Errand<RequestAction> = .init()

  var body: some View {
    PropertyGroup(title: "참여자 \(request.participants.count)명") {
      ForEach(request.participants, id: \.self) { name in
        PropertyLine(title: "참여자", value: name) { Avatar(name: name) }
      }
      Group {
        if request.action(.join) != nil {
          Button { Task { await errand.join(request, in: workspace) } } label: {
            BusyLabel(title: "참여하기", isBusy: errand.running == .join)
          }
        }
        if request.action(.leave) != nil {
          Button { Task { await errand.leave(request, in: workspace) }
          } label: {
            BusyLabel(title: "참여 그만하기", isBusy: errand.running == .leave)
          }
        }
        RefusalLabel(reason: errand.refusal).font(.subheadline)
      }
      .disabled(errand.running != nil)
      .padding(.horizontal, 8)
      .padding(.top, 6)
    }
  }
}
