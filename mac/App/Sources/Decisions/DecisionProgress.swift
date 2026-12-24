import PDDApi
import SwiftUI

/// 끝난 결정을 받아 AI가 지금 하는 일이에요. 확정한 PRD면 구현이 어디까지 왔는지예요.
struct DecisionProgress: View {
  let decision: Decision
  let workspace: Workspace

  var body: some View {
    if let doing = decision.doing {
      BusyNote(text: doing)
    } else if decision.kind == .prd, let request = workspace.request(decision.requestId) {
      HStack(alignment: .firstTextBaseline, spacing: 8) {
        StatusGlyph(request.phase.value1).alignmentGuide(.firstTextBaseline) { $0[.bottom] - 2 }
        Text(request.phase.value1.label)
        if let note = request.note?.value1 {
          RequestNote(note: note)
        }
      }
    }
  }
}
