import SwiftUI

/// 기다리는 결정과 끝난 결정을 나눠 보여 줘요.
struct DecisionList: View {
  let queue: DecisionQueue
  @Binding var selection: Decision.ID?

  var body: some View {
    List(selection: $selection) {
      DecisionSection(title: "기다리는 결정", decisions: queue.waiting)
      DecisionSection(title: "끝난 결정", decisions: queue.closed)
    }
    .overlay { DecisionListNotice(decisions: queue.decisions, problem: queue.problem) }
    .safeAreaBar(edge: .bottom) {
      if queue.decisions != nil, let problem = queue.problem {
        Label(problem, systemImage: "wifi.exclamationmark")
          .font(.callout)
          .padding(12)
          .glassEffect(in: .rect(cornerRadius: 12))
          .padding(12)
      }
    }
    .navigationTitle("결정할 일")
  }
}
