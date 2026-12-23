import PDDApi
import SwiftUI

/// 결정에 필요한 것을 읽고 아래의 유리 막대에서 결정해요.
struct DecisionDetail: View {
  let decision: Decision
  let queue: DecisionQueue

  var body: some View {
    ScrollView {
      VStack(alignment: .leading, spacing: 24) {
        DecisionHeader(decision: decision)
        if let ask = decision.ask {
          VStack(alignment: .leading, spacing: 6) {
            Text(ask.question).font(.title3).fontWeight(.semibold)
            Text(ask.why).foregroundStyle(.secondary)
          }
        }
        VoteList(votes: decision.votes)
        if let prd = decision.prd {
          PrdDocument(prd: prd)
        }
      }
      .textSelection(.enabled)
      .frame(maxWidth: 720, alignment: .leading)
      .padding(28)
      .frame(maxWidth: .infinity)
    }
    .safeAreaBar(edge: .bottom) {
      if decision.state == .waiting {
        DecideBar(decision: decision, queue: queue)
      }
    }
    .navigationTitle(decision.label)
  }
}
