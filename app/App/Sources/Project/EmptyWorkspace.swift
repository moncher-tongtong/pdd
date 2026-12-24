import PDDServerApi
import SwiftUI

/// 들어간 프로젝트가 없는 워크스페이스의 창이에요. 프로젝트가 생기면 바로 열어요.
struct EmptyWorkspace: View {
  let workspace: Components.Schemas.WorkspaceDto
  let session: Session
  @Binding var place: WindowPlace?
  @Binding var sheet: EntrySheet?

  private var guide: String {
    if workspace.browsable {
      return "프로젝트를 둘러보고 들어가거나 되살리면 여기에 나와요."
    }
    // 조직의 관리자에게는 초대해 줄 사람이 없어요.
    guard
      let organization = session.directory.value?.organization(of: workspace.id),
      organization.manages
    else {
      return "프로젝트에 초대받으면 여기에 나와요."
    }
    return organization.workspaces.contains { !$0.projects.isEmpty || $0.browsable }
      ? "이미 있는 프로젝트는 그 프로젝트의 설정에서 옮겨요."
      : "프로젝트가 생기면 여기에 나와요."
  }

  var body: some View {
    EntranceForm(title: workspace.title, guide: "들어간 프로젝트가 없어요. \(guide)", width: 440) {
      VStack(alignment: .leading, spacing: 2) {
        // 하나뿐이던 프로젝트를 보관하면 창이 바로 여기로 와서, 보관했다고 알릴 자리가 여기뿐이에요.
        if !workspace.archived.isEmpty {
          let names = workspace.archived.map(\.name).joined(separator: ", ")
          Label("보관했어요: \(names)", systemImage: "archivebox").padding(8)
        }
        if workspace.browsable {
          EntryRow(title: "프로젝트 둘러보기", symbol: "square.grid.2x2") {
            sheet = .browser(workspace)
          }
        }
        EntryRow(title: "프로젝트 목록 보기", symbol: "list.bullet") { place = nil }
      }
      .padding(.horizontal, -8)
    }
    .navigationTitle(workspace.title)
    .onChange(of: workspace.projects.first?.id, initial: true) { _, project in
      if let project {
        place = WindowPlace(project: project)
      }
    }
  }
}
