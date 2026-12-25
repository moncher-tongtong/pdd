import SwiftUI

/// 결정에 필요한 것을 읽고 아래에 떠 있는 막대에서 결정해요.
struct DecisionDetail: View {
  let decision: Decision
  let window: WindowDesk
  let project: ProjectDesk

  var body: some View {
    let opened = window.desk.queue.feed(of: decision.id)
    ScrollView {
      VStack(alignment: .leading, spacing: 26) {
        VStack(alignment: .leading, spacing: 8) {
          HStack(spacing: 8) {
            Text(
              [window.shownName(of: decision.id.project), decision.topic].compactMap(\.self)
                .joined(separator: " · ")
            )
            .font(.callout)
            .foregroundStyle(.secondary)
            Spacer()
            Button { window.openRequest(of: decision) } label: {
              KeyLabel(title: "PRD 열기", keys: "↩")
            }
            .buttonStyle(.touch(.borderless))
          }
          DetailTitle(text: decision.label)
          if decision.state != .waiting {
            DecisionProgress(decision: decision, project: project)
          }
        }
        if let ask = decision.ask {
          QuestionCard(question: ask.question, why: ask.why)
        }
        if decision.state == .waiting, let reason = decision.reason {
          RestingBuild(reason: reason, decision: decision, window: window, project: project)
        }
        if let plan = decision.serverPlan {
          ServerPlanCard(plan: plan)
        }
        if let prd = decision.prd {
          PrdDocument(prd: prd)
        } else if decision.state == .waiting, opened.value == nil {
          FeedNotice(problem: opened.problem)
        }
        Activity(decision: decision)
      }
      .textSelection(.enabled)
      .readingColumn()
    }
    .safeAreaBar(edge: .bottom) {
      // 거둔 결정은 새로 올라올 때까지 이 자리에서 까닭을 보여 줘요.
      if decision.state == .waiting || decision.state == .withdrawn {
        DecideBar(decision: decision, desk: window.desk)
      }
    }
  }
}
