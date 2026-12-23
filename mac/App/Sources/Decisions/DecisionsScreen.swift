import SwiftUI

/// 왼쪽에서 결정을 고르고 오른쪽에서 읽고 결정해요. J와 K, 화살표로 오르내리고 Return으로 그 PRD를 열어요.
struct DecisionsScreen: View {
  let workspace: Workspace

  var body: some View {
    let desk = workspace.desk
    Group {
      if let decision = desk.current {
        DecisionColumns(decision: decision, workspace: workspace)
          .modifier(SidePanelView(
            requestId: decision.requestId,
            chatTitle: "AI에게 물어보기",
            panel: desk.panel,
            workspace: workspace,
          ) {
            DecisionProperties(decision: decision, workspace: workspace)
          })
          .toolbar {
            StepButtons(position: desk.position, count: desk.shown.count, move: desk.move)
          }
      } else {
        HStack(spacing: 0) {
          DecisionList(desk: desk).frame(width: 360)
          Theme.hairline.frame(width: 1).ignoresSafeArea()
          NoDecision(desk: desk)
        }
      }
    }
    .navigationTitle(Page.decisions.title)
    .onKey { key in
      switch key {
      case "j",
           .downArrow: desk.move(by: 1)
      case "k",
           .upArrow: desk.move(by: -1)
      case .return: workspace.openRequest(of: desk.current)
      default: return false
      }
      return true
    }
  }
}
