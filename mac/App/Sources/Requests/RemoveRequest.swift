import PDDApi
import SwiftUI

/// PRD를 지우는 버튼이에요. 누르면 정말 지울지 먼저 물어요.
struct RemoveRequest: View {
  let request: Request
  let desk: RequestDesk

  var body: some View {
    let errand = desk.errand(on: request.id)
    if let remove = request.action(.remove) {
      VStack(alignment: .leading, spacing: 6) {
        Button { desk.removing = request.id } label: {
          BusyLabel(title: "PRD 지우기…", isBusy: errand.running == .remove)
        }
        .disabled(remove.blocked != nil || errand.running != nil)
        if let blocked = remove.blocked {
          Text(blocked).foregroundStyle(.secondary)
        }
        RefusalLabel(reason: errand.refusal(of: .remove))
      }
      .font(.subheadline)
      .padding(.horizontal, 8)
    }
  }
}
