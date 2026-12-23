import PDDApi
import SwiftUI

/// 요청 하나예요. 위에서 PRD와 구현 과정, 변경 가운데 볼 것을 고르고, 오른쪽에 속성이나 AI와의 대화를 펼쳐요.
struct RequestDetail: View {
  let request: Request
  let workspace: Workspace
  let desk: RequestDesk

  var body: some View {
    Group {
      switch desk.section {
      case .prd: PrdPane(request: request, workspace: workspace)
      case .steps: StepsPane(request: request, workspace: workspace)
      case .changes: ChangesPane(request: request, workspace: workspace)
      }
    }
    .id(request.id)
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .safeAreaBar(edge: .top) {
      WrapRow(alignment: .center) {
        HStack(spacing: 6) {
          ForEach(RequestDesk.Section.allCases, id: \.self) { section in
            Button(section.label) { desk.section = section }
              .buttonStyle(.pill(isSelected: section == desk.section))
              .help(section.label, keys: "⌥⌘\(section.number)")
          }
        }
        .fixedSize()
        HStack {
          if !desk.panel.isShowing(.properties) {
            BuildActions(request: request, workspace: workspace, place: .bar).id(request.id)
          }
        }
      }
      .padding(.horizontal, 20)
      .padding(.vertical, 8)
    }
    .modifier(SidePanelView(
      requestId: request.id,
      chatTitle: "AI와 이야기하기",
      panel: desk.panel,
      workspace: workspace,
    ) {
      RequestProperties(request: request, workspace: workspace)
    })
    .navigationTitle(request.label)
  }
}
