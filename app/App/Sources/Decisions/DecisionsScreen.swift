import SwiftUI

/// 왼쪽에서 결정을 고르고 오른쪽에서 읽고 결정해요. J와 K, 화살표로 오르내리고 Return으로 그 PRD를 열어요.
///
/// 탭 배치에서는 목록만 보이고, 고른 결정이 그 위로 밀려 들어와요.
struct DecisionsScreen: View {
  let window: WindowDesk
  /// 탭 배치에서 목록 위로 연 결정이에요.
  let opened: Decision.ID?

  var body: some View {
    let desk = window.desk
    let isListOnly = window.arrangement == .tabs && opened == nil
    let selection = isListOnly ? nil : desk.selection
    Group {
      if isListOnly {
        DecisionList(window: window)
          .overlay {
            if desk.shown.isEmpty {
              NoDecision(window: window)
            }
          }
      } else if let decision = desk.current {
        let project = window.project(decision.id.project)
        DecisionColumns(decision: decision, window: window, project: project)
          .modifier(SidePanelView(
            requestId: decision.requestId,
            chatTitle: "AI에게 물어보기",
            panel: desk.panel,
            window: window,
            project: project,
          ) {
            DecisionProperties(decision: decision, window: window, project: project)
          })
          .toolbar {
            StepButtons(position: desk.position, count: desk.shown.count, move: desk.move)
          }
      } else {
        HStack(spacing: 0) {
          if window.arrangement == .sidebar {
            DecisionList(window: window).frame(width: 360)
            Theme.hairline.frame(width: 1).ignoresSafeArea()
          }
          if let selection {
            FeedNotice(problem: desk.queue.feed(of: selection).problem)
          } else {
            NoDecision(window: window)
          }
        }
      }
    }
    .navigationTitle(Page.decisions.title)
    .task(id: selection) {
      if let selection {
        await window.follow(selection)
      }
    }
    .onKey { key in
      guard !isListOnly else { return false }
      switch key {
      case "j",
           .downArrow: desk.move(by: 1)
      case "k",
           .upArrow: desk.move(by: -1)
      case .return: window.openRequest(of: desk.current)
      default: return false
      }
      return true
    }
  }
}
