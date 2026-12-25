import PDDServerApi
import SwiftUI

/// 들어간 프로젝트가 없는 워크스페이스의 창이에요. 프로젝트가 생기면 바로 열어요.
struct EmptyWorkspace: View {
  let workspace: Components.Schemas.WorkspaceDto
  let session: Session
  @Binding var place: WindowPlace?
  @Binding var sheet: EntrySheet?

  private var guide: String {
    guard !workspace.guest else {
      return workspace.browsable
        ? "프로젝트를 복원하면 여기에 나와요."
        : "프로젝트에 초대받으면 여기에 나와요."
    }
    let opening = Device.opensFolders
      ? "앱 코드가 있는 폴더로 프로젝트를 만들면 여기에 나와요."
      : "Mac에서 Nod를 켜고 앱 코드가 있는 폴더로 프로젝트를 만들면 여기에 나와요."
    if workspace.browsable {
      return "\(opening) 이미 있는 프로젝트는 둘러보고 들어가거나 복원할 수 있어요."
    }
    let organization = session.directory.value?.organization(of: workspace.id)
    if
      let organization,
      organization.manages,
      organization.workspaces.contains(where: { !$0.projects.isEmpty || $0.browsable })
    {
      return "\(opening) 이미 있는 프로젝트는 그 프로젝트의 설정에서 이 워크스페이스로 옮길 수 있어요."
    }
    return opening
  }

  /// 앱 메뉴에서도 열 수 있게 알려요.
  private var showsSettings: Binding<Bool> {
    Binding { sheet == .settings(workspace.id) } set: { isShown in
      sheet = isShown ? .settings(workspace.id) : nil
    }
  }

  var body: some View {
    EntranceForm(title: workspace.title, guide: "들어간 프로젝트가 없어요. \(guide)", width: 440) {
      VStack(alignment: .leading, spacing: 2) {
        // 하나뿐이던 프로젝트를 보관하면 창이 바로 여기로 와서, 보관했다고 알릴 자리가 여기뿐이에요.
        if !workspace.archived.isEmpty {
          let names = workspace.archived.map(\.name).joined(separator: ", ")
          Label("보관한 프로젝트: \(names)", systemImage: "archivebox").padding(8)
        }
        #if os(macOS)
        if !workspace.guest {
          FolderOpener(title: "앱 폴더로 프로젝트 만들기", target: .new(workspace)) {
            place = WindowPlace(project: $0)
          } ask: {
            sheet = .link($0, workspace)
          }
          .mainButton()
          .controlSize(.large)
          .padding(.horizontal, 8)
          .padding(.bottom, 14)
        }
        #endif
        if workspace.browsable {
          EntryRow(title: "프로젝트 둘러보기", symbol: "square.grid.2x2") {
            sheet = .browser(workspace)
          }
        }
        EntryRow(title: "프로젝트 목록 보기", symbol: "list.bullet") { place = nil }
        EntryRow(title: Page.settings.title, symbol: Page.settings.symbol) {
          showsSettings.wrappedValue = true
        }
      }
      .padding(.horizontal, -8)
    }
    .navigationTitle(workspace.title)
    .focusedSceneValue(\.showsEntrySettings, showsSettings)
    .onChange(of: workspace.projects.first?.id, initial: true) { _, project in
      if let project {
        place = WindowPlace(project: project)
      }
    }
  }
}
