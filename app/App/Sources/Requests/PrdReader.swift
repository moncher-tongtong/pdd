import PDDApi
import SwiftUI

/// 적은 PRD를 읽어요. 그 위에 멈춘 까닭과 아직 정하지 않은 것을 먼저 보여 줘요.
struct PrdReader: View {
  let prd: RequestPrd
  let request: Request
  let desk: PrdDesk
  let project: ProjectDesk

  var body: some View {
    if let problem = prd.problem {
      PrdNotice(
        title: "대화를 PRD에 반영하지 못했어요",
        symbol: "exclamationmark.triangle",
        color: Theme.returned,
      ) {
        ReasonText(text: problem).foregroundStyle(.secondary)
        if request.action(.rewrite) != nil {
          Button { Task { await desk.rewrite() } } label: {
            BusyLabel(title: "다시 쓰기", isBusy: desk.errand.running == .rewrite)
          }
          .disabled(desk.errand.running != nil)
        }
        RefusalLabel(reason: desk.errand.refusal)
      }
    }
    if let document = prd.prd?.value1 {
      if prd.state.value1 == .writing {
        Text("AI가 PRD를 새로 쓰는 동안 이전 PRD를 보여 줘요.")
          .foregroundStyle(.secondary)
      }
      if !prd.left.isEmpty {
        PrdNotice(
          title: "\(PrdPart.left.title) \(prd.left.count)개",
          symbol: PrdPart.left.symbol,
          color: Theme.waiting,
        ) {
          ForEach(prd.left, id: \.self) { PrdLine(text: $0, symbol: "circle.dashed") }
          chatButton("AI와 대화하며 정하기")
        }
      }
      PrdDocument(prd: document)
    } else if prd.state.value1 == .writing {
      Text("AI가 PRD를 다 쓰면 여기에 나와요.")
        .foregroundStyle(.secondary)
    } else {
      VStack(alignment: .leading, spacing: 12) {
        Text("아직 PRD가 없어요").font(.title3.weight(.medium))
        Text("AI와 대화하며 하나씩 정하면 AI가 여기에 PRD를 써요.").foregroundStyle(.secondary)
        chatButton("AI와 대화하기")
      }
    }
  }

  private func chatButton(_ title: String) -> some View {
    Button(title) { project.requestDesk.panel.show(.chat) }
  }
}
