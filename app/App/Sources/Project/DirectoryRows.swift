import PDDServerApi
import SwiftUI

/// 한 서버에서 들어간 프로젝트예요. 들어간 프로젝트가 없는 워크스페이스는 그 워크스페이스를 열어요. 둘러보고 들어가거나 초대 코드를 넣으면 늘어나요. 열 수 있는 프로젝트가 없어도 다른 계정으로 바꿀 수 있게 로그아웃도 여기에 둬요.
struct DirectoryRows: View {
  let server: ServerID
  let session: Session
  let directory: Directory
  let open: (WindowPlace) -> Void
  @State private var browsed: Components.Schemas.WorkspaceDto?
  @State private var isEnteringCode = false

  var body: some View {
    // 본문이 읽지 않으면, 다른 화면에서 목록으로 돌아왔을 때 iOS가 바뀐 것을 놓쳐서 시트를 띄우지 않아요.
    let _ = (browsed, isEnteringCode)
    VStack(alignment: .leading, spacing: 2) {
      ForEach(directory.workspaces, id: \.id) { workspace in
        Text(workspace.title)
          .font(.subheadline)
          .foregroundStyle(.secondary)
          .padding(.leading, 8)
          .padding(.vertical, 4)
          .accessibilityAddTraits(.isHeader)
        ForEach(workspace.projects, id: \.id) { project in
          Button { open(project: project.id) } label: { ProjectRow(project: project) }
            .buttonStyle(.quietRow(isSelected: false))
        }
        if workspace.projects.isEmpty {
          EntryRow(title: "워크스페이스 열기", symbol: "square.stack") {
            open(WindowPlace(server: server, workspace: workspace.id))
          }
        }
        if workspace.browsable {
          EntryRow(title: "프로젝트 둘러보기", symbol: "square.grid.2x2") { browsed = workspace }
        }
      }
      if directory.workspaces.isEmpty {
        Text("아직 들어간 프로젝트가 없어요. 받은 초대 코드를 넣으면 여기에 나와요.")
          .foregroundStyle(.secondary)
          .padding(.horizontal, 8)
          .padding(.vertical, 6)
      }
      if let name = session.visit?.name {
        EntryRow(title: "초대 코드 넣기", symbol: "ticket") { isEnteringCode = true }
        EntryRow(
          title: "\(name) 계정에서 로그아웃",
          symbol: "rectangle.portrait.and.arrow.right",
        ) {
          Task { await session.signOut() }
        }
        RefusalLabel(reason: session.errand.refusal(of: .signOut)).padding(.horizontal, 8)
      }
    }
    .padding(.horizontal, -8)
    .sheet(item: $browsed) { ProjectBrowser(workspace: $0, session: session, open: open(project:)) }
    .sheet(isPresented: $isEnteringCode) { InviteCodeForm(session: session, open: open(project:)) }
  }

  private func open(project: String) {
    open(WindowPlace(server: server, project: project))
  }
}
