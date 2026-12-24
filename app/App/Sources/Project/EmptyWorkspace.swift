import PDDServerApi
import SwiftUI

/// 들어간 프로젝트가 없는 워크스페이스의 창이에요. 프로젝트가 생기면 바로 열어요.
struct EmptyWorkspace: View {
  let workspace: Components.Schemas.WorkspaceDto
  let session: Session
  @Binding var place: WindowPlace?
  @State private var isBrowsing = false

  private var guide: String {
    // 워크스페이스를 만들 수 있는 사람에게는 초대해 줄 사람이 없어요.
    if session.directory.value?.newWorkspace != nil {
      "이미 있는 프로젝트는 그 프로젝트의 설정에서 옮겨요."
    } else if workspace.browsable {
      "프로젝트에 초대받거나, 둘러보고 들어가면 여기에 나와요."
    } else {
      "프로젝트에 초대받으면 여기에 나와요."
    }
  }

  var body: some View {
    CenteredForm(width: 440, spacing: 22) {
      VStack(alignment: .leading, spacing: 6) {
        Text(workspace.title).font(.title.weight(.semibold))
        Text("들어간 프로젝트가 없어요. \(guide)").foregroundStyle(.secondary)
      }
      // 하나뿐이던 프로젝트를 보관하면 창이 바로 여기로 와서, 보관했다고 알릴 자리가 여기뿐이에요.
      if !workspace.archived.isEmpty {
        let names = workspace.archived.map(\.name).joined(separator: ", ")
        Label("보관했어요: \(names)", systemImage: "archivebox")
      }
      VStack(alignment: .leading, spacing: 2) {
        if workspace.browsable {
          EntryRow(title: "프로젝트 둘러보기", symbol: "square.grid.2x2") { isBrowsing = true }
        }
        EntryRow(title: "프로젝트 목록 보기", symbol: "list.bullet") { place = nil }
      }
      .padding(.horizontal, -8)
    }
    .navigationTitle(workspace.title)
    .sheet(isPresented: $isBrowsing) {
      ProjectBrowser(workspace: workspace, session: session) { place = WindowPlace(project: $0) }
    }
    .onChange(of: workspace.projects.first?.id, initial: true) { _, project in
      if let project {
        place = WindowPlace(project: project)
      }
    }
  }
}
