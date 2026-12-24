import PDDServerApi
import SwiftUI

/// 들어간 프로젝트예요. 들어간 프로젝트가 없는 워크스페이스는 그 워크스페이스를 열어요. 둘러보고 들어가거나 초대 코드를 넣으면 늘어나요. 열 수 있는 프로젝트가 없어도 다른 계정으로 바꿀 수 있게 로그아웃도 여기에 둬요.
struct DirectoryRows: View {
  let session: Session
  let directory: Directory
  @Binding var sheet: EntrySheet?
  let open: (WindowPlace) -> Void

  var body: some View {
    VStack(alignment: .leading, spacing: 2) {
      ForEach(directory.organizations, id: \.id) { organization in
        heading(organization.title).font(.headline).padding(.top, 8)
        RefusalLabel(reason: organization.problem).padding(.horizontal, 8)
        // 조직과 이름이 같은 워크스페이스 하나만 있으면 같은 이름을 두 번 적지 않아요.
        let isPlain = organization.workspaces.map(\.title) == [organization.title]
        ForEach(organization.workspaces, id: \.id) { workspace in
          if !isPlain {
            heading(workspace.title).font(.subheadline).foregroundStyle(.secondary)
          }
          rows(of: workspace)
        }
      }
      EntryRow(title: "조직 만들기", symbol: "building.2") { sheet = .newOrganization }
        .padding(.top, 14)
      EntryRow(title: "초대 코드 넣기", symbol: "ticket") { sheet = .inviteCode }
      if let me = session.me {
        EntryRow(
          title: "\(me.name) 계정에서 로그아웃",
          symbol: "rectangle.portrait.and.arrow.right",
        ) {
          Task { await session.signOut() }
        }
        RefusalLabel(reason: session.errand.refusal(of: .signOut)).padding(.horizontal, 8)
      }
    }
    .padding(.horizontal, -8)
  }

  private func heading(_ title: String) -> some View {
    Text(title)
      .padding(.leading, 8)
      .padding(.vertical, 4)
      .accessibilityAddTraits(.isHeader)
  }

  @ContentBuilder
  private func rows(of workspace: Components.Schemas.WorkspaceDto) -> some View {
    ForEach(workspace.projects, id: \.id) { project in
      Button { open(WindowPlace(project: project.id)) } label: { ProjectRow(project: project) }
        .buttonStyle(.quietRow(isSelected: false))
    }
    if workspace.projects.isEmpty {
      EntryRow(title: "워크스페이스 열기", symbol: "square.stack") {
        open(WindowPlace(workspace: workspace.id))
      }
    }
    if workspace.browsable {
      EntryRow(title: "프로젝트 둘러보기", symbol: "square.grid.2x2") {
        sheet = .browser(workspace)
      }
    }
  }
}
