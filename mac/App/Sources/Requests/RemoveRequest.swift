import PDDApi
import SwiftUI

/// PRD를 지워요. 아이디어에서 나왔으면 아이디어는 남아요.
struct RemoveRequest: View {
  let request: Request
  let workspace: Workspace
  @State private var errand: Errand<RequestAction> = .init()
  @State private var isAsking = false

  private var warning: String {
    let gone = "PRD와 AI와 나눈 이야기, 만들던 코드가 사라지고 되살릴 수 없어요."
    return request.direct ? gone : "\(gone) 아이디어와 의견은 남아서 다듬은 뒤 다시 컨펌할 수 있어요."
  }

  var body: some View {
    if let remove = request.action(.remove) {
      VStack(alignment: .leading, spacing: 6) {
        Button { isAsking = true } label: {
          BusyLabel(title: "PRD 지우기…", isBusy: errand.running != nil)
        }
        .disabled(remove.blocked != nil || errand.running != nil)
        if let blocked = remove.blocked {
          Text(blocked).foregroundStyle(.secondary)
        }
        RefusalLabel(reason: errand.refusal)
      }
      .font(.subheadline)
      .padding(.horizontal, 8)
      .confirmationDialog("‘\(request.label)’ PRD를 지울까요?", isPresented: $isAsking) {
        Button("지우기", role: .destructive) {
          Task { await errand.remove(request, from: workspace) }
        }
        Button("취소", role: .cancel) {}
      } message: {
        Text(warning)
      }
    }
  }
}
