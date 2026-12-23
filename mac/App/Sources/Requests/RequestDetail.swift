import PDDApi
import SwiftUI

/// 요청 하나예요. 위에서 PRD와 구현 과정, 변경 가운데 볼 것을 고르고, 오른쪽에 속성이나 AI와의 대화를 펼쳐요.
struct RequestDetail: View {
  let request: Request
  let workspace: Workspace
  @Bindable var desk: RequestDesk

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
      HStack(spacing: 6) {
        ForEach(RequestDesk.Section.allCases, id: \.self) { section in
          Button(section.label) { desk.section = section }
            .buttonStyle(.pill(isSelected: section == desk.section))
        }
        Spacer()
        BuildActions(request: request, workspace: workspace).id(request.id)
      }
      .padding(.horizontal, 20)
      .padding(.vertical, 8)
    }
    .inspector(isPresented: $desk.showsPanel) {
      Group {
        switch desk.panel {
        case .properties: RequestProperties(request: request, workspace: workspace)
        case .chat: ChatPane(requestId: request.id, workspace: workspace)
        }
      }
      .id(request.id)
      .inspectorColumnWidth(min: 240, ideal: 320, max: 640)
    }
    .navigationTitle(request.label)
    .toolbar {
      ToolbarSpacer(.fixed)
      ToolbarItemGroup {
        Button("AI와 이야기하기", systemImage: "bubble.left.and.text.bubble.right") {
          desk.toggle(.chat)
        }
        Button("속성", systemImage: "sidebar.trailing") { desk.toggle(.properties) }
      }
    }
  }
}
