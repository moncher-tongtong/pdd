import SwiftUI

/// 목록과 고른 결정이에요. 옆 패널까지 펼쳐서 좁아지면 목록을 감추고 읽던 것을 보여 줘요. 탭 배치에서는 목록 위로 밀려 들어온 것이라 결정만 보여요.
struct DecisionColumns: View {
  let decision: Decision
  let window: WindowDesk
  let project: ProjectDesk

  var body: some View {
    GeometryReader { geometry in
      HStack(spacing: 0) {
        if window.arrangement == .sidebar, geometry.size.width >= 620 {
          DecisionList(window: window)
            .overlay {
              if window.desk.shown.isEmpty {
                Text(window.desk.tab.emptyLabel).foregroundStyle(.secondary)
              }
            }
            .frame(width: min(max(geometry.size.width * 0.4, 280), 360))
          Theme.hairline.frame(width: 1).ignoresSafeArea()
        }
        DecisionDetail(decision: decision, window: window, project: project).id(decision.id)
      }
    }
  }
}
