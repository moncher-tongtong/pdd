import PDDApi
import SwiftUI

/// 결정에 필요한 것을 읽고 아래에 떠 있는 막대에서 결정해요.
struct DecisionDetail: View {
  let decision: Decision
  let workspace: Workspace

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 26) {
        VStack(alignment: .leading, spacing: 8) {
          HStack(spacing: 8) {
            Text(decision.topic).font(.callout).foregroundStyle(.secondary)
            Spacer()
            Button { workspace.openRequest(of: decision) } label: {
              KeyLabel(title: "PRD 열기", keys: "↩")
            }
            .buttonStyle(.borderless)
          }
          DetailTitle(text: decision.label)
          if decision.state != .waiting {
            DecisionProgress(decision: decision, workspace: workspace)
          }
        }
        if let ask = decision.ask {
          QuestionCard(question: ask.question, why: ask.why)
        }
        if let prd = decision.prd {
          PrdDocument(prd: prd)
        }
        Activity(createdAt: decision.createdAt, votes: decision.votes)
      }
      .textSelection(.enabled)
      .frame(maxWidth: 680, alignment: .leading)
      .padding(.horizontal, 36)
      .padding(.vertical, 24)
      .frame(maxWidth: .infinity)
    }
    .safeAreaBar(edge: .bottom) {
      if decision.state == .waiting {
        DecideBar(decision: decision, desk: workspace.desk)
      }
    }
  }
}
