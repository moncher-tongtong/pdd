import SwiftUI

/// 서버에 붙은 창이에요. 프로젝트나 빈 워크스페이스를 보여 주고, 어느 쪽도 정하지 않았으면 고르게 해요.
struct ServerWindow: View {
  let session: Session
  @Binding var place: WindowPlace?

  var body: some View {
    if place?.project != nil {
      OpenedWorkspace(session: session, place: $place)
        // 다른 사람이 들어오면 적던 것과 지켜보던 것까지 새로 시작해요.
        .id(ObjectIdentifier(session.directory))
    } else {
      Entrance(session: session) { directory in
        Group {
          if let workspace = directory.workspace(place?.workspace) {
            EmptyWorkspace(workspace: workspace, session: session, place: $place)
          } else {
            ProjectChooser(session: session, directory: directory) { place = $0 }
          }
        }
        .safeAreaInset(edge: .bottom, spacing: 0) {
          ConnectionNotice(status: session.live.status)
        }
      }
    }
  }
}
