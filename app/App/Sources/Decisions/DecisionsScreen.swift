import SwiftUI

/// 왼쪽에서 결정을 고르고 오른쪽에서 읽고 결정해요. J와 K, 화살표로 오르내리고 Return으로 그 PRD를 열어요.
///
/// 탭 배치에서는 목록만 보이고, 고른 결정이 그 위로 밀려 들어와요.
struct DecisionsScreen: View {
  let workspace: Workspace
  /// 탭 배치에서 목록 위로 연 결정이에요.
  let opened: Decision.ID?

  var body: some View {
    let desk = workspace.desk
    let isListOnly = workspace.arrangement == .tabs && opened == nil
    Group {
      if isListOnly {
        DecisionList(workspace: workspace)
          .overlay {
            if desk.shown.isEmpty {
              NoDecision(workspace: workspace)
            }
          }
      } else if let decision = workspace.openedDecision {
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
          if workspace.arrangement == .sidebar {
            DecisionList(workspace: workspace).frame(width: 360)
            Theme.hairline.frame(width: 1).ignoresSafeArea()
          }
          NoDecision(workspace: workspace)
        }
      }
    }
    .navigationTitle(Page.decisions.title)
    .onKey { key in
      guard !isListOnly else { return false }
      switch key {
      case "j",
           .downArrow: desk.move(by: 1)
      case "k",
           .upArrow: desk.move(by: -1)
      case .return: workspace.openRequest(of: workspace.openedDecision)
      default: return false
      }
      return true
    }
  }
}
