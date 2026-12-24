import PDDServerApi
import SwiftUI

/// 한 서버에서 들어간 프로젝트예요. 둘러보고 들어가거나 초대 코드를 넣으면 늘어나요. 열 수 있는 프로젝트가 없어도 다른 계정으로 바꿀 수 있게 로그아웃도 여기에 둬요.
struct DirectoryRows: View {
  private static let uninvited = "아직 들어간 프로젝트가 없어요. 받은 초대 코드를 넣으면 여기에 나와요."

  let session: Session
  let directory: Directory
  let open: (String) -> Void
  @State private var browsed: Components.Schemas.WorkspaceDto?
  @State private var isEnteringCode = false

  var body: some View {
    VStack(alignment: .leading, spacing: 2) {
      ForEach(directory.workspaces, id: \.id) { workspace in
        Text(workspace.title)
          .font(.subheadline)
          .foregroundStyle(.secondary)
          .padding(.leading, 8)
          .padding(.vertical, 4)
          .accessibilityAddTraits(.isHeader)
        ForEach(workspace.projects, id: \.id) { project in
          Button { open(project.id) } label: { ProjectRow(project: project) }
            .buttonStyle(.quietRow(isSelected: false))
        }
        if workspace.projects.isEmpty {
          nothing(
            workspace.open > 0
              ? "아직 들어간 프로젝트가 없어요. 프로젝트를 둘러보고 들어가거나, 받은 초대 코드를 넣어요."
              : Self.uninvited
          )
        }
        if workspace.open > 0 {
          row("프로젝트 둘러보기", symbol: "square.grid.2x2") { browsed = workspace }
        }
      }
      if directory.workspaces.isEmpty {
        nothing(Self.uninvited)
      }
      if let name = session.visit?.name {
        row("초대 코드 넣기", symbol: "ticket") { isEnteringCode = true }
        row("\(name) 계정에서 로그아웃", symbol: "rectangle.portrait.and.arrow.right") {
          Task { await session.signOut() }
        }
        RefusalLabel(reason: session.errand.refusal(of: .signOut)).padding(.horizontal, 8)
      }
    }
    .padding(.horizontal, -8)
    .sheet(item: $browsed) { ProjectBrowser(workspace: $0, session: session, open: open) }
    .sheet(isPresented: $isEnteringCode) { InviteCodeForm(session: session, open: open) }
  }

  private func nothing(_ guide: String) -> some View {
    Text(guide)
      .foregroundStyle(.secondary)
      .padding(.horizontal, 8)
      .padding(.vertical, 6)
  }

  private func row(
    _ title: String,
    symbol: String,
    action: @escaping () -> Void,
  ) -> some View {
    Button(action: action) {
      HStack(spacing: 10) {
        Image(systemName: symbol).glyphColumn(width: 18).accessibilityHidden(true)
        Text(title)
      }
      .foregroundStyle(.secondary)
      .padding(.vertical, 3)
    }
    .buttonStyle(.quietRow(isSelected: false))
  }
}
