import PDDApi
import SwiftUI

/// 결정에 필요한 것을 읽고 아래에 떠 있는 막대에서 결정해요.
struct DecisionDetail: View {
  let decision: Decision
  let desk: DecisionDesk

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 26) {
        VStack(alignment: .leading, spacing: 8) {
          Text(decision.label).font(.title).fontWeight(.semibold)
          if let doing = decision.doing {
            HStack(spacing: 6) {
              ProgressView().controlSize(.mini)
              Text(doing)
            }
            .foregroundStyle(.secondary)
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
        DecideBar(decision: decision, desk: desk)
      }
    }
  }
}
