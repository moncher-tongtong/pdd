import PDDServerApi
import SwiftUI

/// 워크스페이스에 있는 프로젝트를 둘러보고 들어가요. 들어간 프로젝트는 바로 열어요.
struct ProjectBrowser: View {
  let title: String
  let open: (String) -> Void
  @State private var desk: WorkspaceDesk
  @Environment(\.dismiss) private var dismiss

  private var isJoining: Bool {
    desk.errands.isBusy
  }

  init(
    workspace: Components.Schemas.WorkspaceDto,
    session: Session,
    open: @escaping (String) -> Void,
  ) {
    title = workspace.title
    self.open = open
    _desk = State(initialValue: WorkspaceDesk(workspace.id, of: session))
  }

  var body: some View {
    SheetForm(width: 480, padding: 24) {
      VStack(alignment: .leading, spacing: 6) {
        Text("프로젝트 둘러보기").font(.title2.weight(.semibold))
        Text(title).foregroundStyle(.secondary)
      }
      if let projects = desk.workspace.value?.projects {
        SheetCard(count: projects.count) {
          ForEach(projects, id: \.id) { project in
            BrowsedProjectRow(project: project, desk: desk) {
              Task {
                if await desk.join(project) {
                  dismiss()
                  open(project.id)
                }
              }
            }
          }
        }
        .disabled(isJoining)
      } else {
        FeedNotice(problem: desk.workspace.problem).frame(minHeight: 160)
      }
    } actions: {
      HStack {
        Spacer()
        Button("닫기") { dismiss() }.keyboardShortcut(.cancelAction).disabled(isJoining)
      }
    }
    .interactiveDismissDisabled(isJoining)
    .task { await desk.follow() }
  }
}
