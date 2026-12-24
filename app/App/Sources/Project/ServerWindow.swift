import SwiftUI

/// 서버 하나의 창이에요. 볼 프로젝트를 정하지 않았으면 들어간 프로젝트 가운데서 고르게 해요.
struct ServerWindow: View {
  let session: Session
  @Binding var project: String?

  var body: some View {
    if let project {
      OpenedProject(id: project, session: session) { self.project = nil }
        .id(project)
        // 다른 사람이 들어오면 적던 것과 지켜보던 것까지 새로 시작해요.
        .id(ObjectIdentifier(session.directory))
    } else {
      Entrance(session: session) { directory in
        ProjectChooser(session: session, directory: directory) { project = $0 }
      }
    }
  }
}
