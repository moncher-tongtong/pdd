import PDDApi
import SwiftUI

/// 적은 PRD를 읽어요. 그 위에 멈춘 까닭과 더 정할 것을 먼저 보여 줘요.
struct PrdReader: View {
  let prd: RequestPrd
  let request: Request
  let desk: PrdDesk
  let workspace: Workspace

  var body: some View {
    if let problem = prd.problem {
      PrdNotice(
        title: "PRD를 정리하지 못했어요",
        symbol: "exclamationmark.triangle",
        color: Theme.returned,
      ) {
        ReasonText(text: problem).foregroundStyle(.secondary)
        if request.action(.rewrite) != nil {
          Button { Task { await desk.rewrite() } } label: {
            BusyLabel(title: "다시 정리하기", isBusy: desk.errand.running == .rewrite)
          }
          .disabled(desk.errand.running != nil)
        }
        RefusalLabel(reason: desk.errand.refusal)
      }
    }
    if let document = prd.prd?.value1 {
      if prd.state.value1 == .writing {
        Text("마칠 때까지 앞서 적은 PRD를 보여 줘요.")
          .foregroundStyle(.secondary)
      }
      if !prd.left.isEmpty {
        PrdNotice(
          title: "\(PrdPart.left.title) \(prd.left.count)개",
          symbol: PrdPart.left.symbol,
          color: Theme.waiting,
        ) {
          ForEach(prd.left, id: \.self) { PrdLine(text: $0, symbol: "circle.dashed") }
          chatButton("AI와 이야기하며 정하기")
        }
      }
      PrdDocument(prd: document)
    } else if prd.state.value1 == .writing {
      Text("마치면 PRD가 여기에 나와요.")
        .foregroundStyle(.secondary)
    } else {
      VStack(alignment: .leading, spacing: 12) {
        Text("아직 PRD가 없어요").font(.title3.weight(.medium))
        Text("AI와 이야기하며 하나씩 정하면 AI가 여기에 옮겨 적어요.").foregroundStyle(.secondary)
        chatButton("AI와 이야기하기")
      }
    }
  }

  private func chatButton(_ title: String) -> some View {
    Button(title) { workspace.requestDesk.panel.show(.chat) }
  }
}
