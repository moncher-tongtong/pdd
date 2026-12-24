import PDDServerApi
import SwiftUI

/// 다른 프로젝트나 워크스페이스로 가는 시트를 띄워요. 들어간 프로젝트는 바로 열어요.
struct PlaceSheets: ViewModifier {
  let session: Session
  @Bindable var window: WindowDesk
  private let open: ProjectOpener = .init()

  func body(content: Content) -> some View {
    content.sheet(item: $window.placeSheet) { sheet in
      switch sheet {
      case .places:
        PlacesSheet(session: session, window: window)

      case .browser:
        ProjectBrowser(workspace: window.workspace, session: session) { open($0, from: window) }
          .id(window.workspace.id)

      case .newWorkspace(let organization):
        NewWorkspaceForm(organization: organization, session: session) {
          open(WindowPlace(workspace: $0))
        }

      case .newOrganization:
        NewOrganizationForm(session: session) { open(WindowPlace(workspace: $0)) }

      case .inviteCode:
        InviteCodeForm(session: session) { open($0, from: window) }

      #if os(macOS)
      case .link(let app):
        LinkSheet(app: app, target: .new(window.workspace)) { open($0, from: window) }
      #endif
      }
    }
  }
}
