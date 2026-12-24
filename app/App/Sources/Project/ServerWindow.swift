import PDDServerApi
import SwiftUI

/// 서버에 붙은 창이에요. 프로젝트나 빈 워크스페이스를 보여 주고, 어느 쪽도 정하지 않았으면 고르게 해요. 들어간 곳이 없으면 들어갈 곳부터 만들어요.
struct ServerWindow: View {
  let session: Session
  @Binding var place: WindowPlace?
  @State private var sheet: EntrySheet?

  /// `sheet`는 창이 뜰 때부터 띄울 시트예요.
  init(session: Session, place: Binding<WindowPlace?>, sheet: EntrySheet? = nil) {
    self.session = session
    _place = place
    _sheet = State(initialValue: sheet)
  }

  var body: some View {
    // 본문이 읽지 않으면, 다른 화면에서 목록으로 돌아왔을 때 iOS가 바뀐 것을 놓쳐서 시트를 띄우지 않아요.
    let _ = sheet
    ZStack {
      if place?.project != nil {
        OpenedWorkspace(session: session, place: $place)
          // 다른 사람이 들어오면 적던 것과 지켜보던 것까지 새로 시작해요.
          .id(ObjectIdentifier(session.directory))
      } else {
        entrance
      }
    }
    // 들어갈 곳이 생기면 시트를 띄운 화면이 바뀌어요. 그 화면에 붙이면 사라지면서 닫힌 시트를 또 닫게 돼요.
    .sheet(item: $sheet) { sheet in
      switch sheet {
      case .newOrganization:
        NewOrganizationForm(session: session) { place = WindowPlace(workspace: $0) }

      case .inviteCode:
        InviteCodeForm(session: session) { place = WindowPlace(project: $0) }

      case .browser(let workspace):
        ProjectBrowser(workspace: workspace, session: session) { place = WindowPlace(project: $0) }

      case .settings(let workspace):
        EntrySettings(workspace: workspace, session: session)

      #if os(macOS)
      case .link(let app, let workspace):
        LinkSheet(app: app, target: .new(workspace)) { place = WindowPlace(project: $0) }
      #endif
      }
    }
    .onChange(of: session.me?.id) { sheet = nil }
  }

  private var entrance: some View {
    Entrance(session: session) { directory in
      Group {
        if let workspace = directory.workspace(place?.workspace) {
          EmptyWorkspace(workspace: workspace, session: session, place: $place, sheet: $sheet)
        } else if directory.organizations.isEmpty {
          FirstPlace(session: session, sheet: $sheet)
        } else {
          ProjectChooser(session: session, directory: directory, sheet: $sheet) { place = $0 }
        }
      }
      .safeAreaInset(edge: .bottom, spacing: 0) {
        ConnectionNotice(status: session.live.status)
      }
    }
  }
}
