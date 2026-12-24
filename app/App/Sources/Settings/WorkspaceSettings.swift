import PDDServerApi
import SwiftUI

/// 워크스페이스를 보고 바꾸는 묶음이에요. 내가 바꿀 수 없으면 까닭을 알려요.
struct WorkspaceSettings<Rows: View>: View {
  @ContentBuilder let rows: (Workspace, WorkspaceDesk) -> Rows
  @State private var desk: WorkspaceDesk

  init(
    id: String,
    session: Session,
    @ContentBuilder rows: @escaping (Workspace, WorkspaceDesk) -> Rows,
  ) {
    self.rows = rows
    _desk = State(initialValue: WorkspaceDesk(id, of: session))
  }

  var body: some View {
    VStack(alignment: .leading, spacing: 20) {
      if let workspace = desk.workspace.value {
        if let locked = workspace.locked {
          Label(locked, systemImage: "lock").foregroundStyle(.secondary)
        }
        rows(workspace, desk)
      } else {
        FeedNotice(problem: desk.workspace.problem).frame(minHeight: 240)
      }
    }
    .task { await desk.follow() }
  }
}
