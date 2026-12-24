import PDDServerApi
import SwiftUI

/// 고른 프로젝트의 창이에요. 로그인이 풀려도 보던 것과 적던 것을 들고 있어서, 같은 사람이 돌아오면 이어 써요.
struct OpenedProject: View {
  let id: String
  let session: Session
  let showList: () -> Void
  @State private var window: WindowDesk

  init(id: String, session: Session, showList: @escaping () -> Void) {
    self.id = id
    self.session = session
    self.showList = showList
    _window = State(initialValue: WindowDesk(
      client: session.server.client(of: id),
      live: ProjectLive(live: session.live, project: id),
    ))
  }

  var body: some View {
    Entrance(session: session) { directory in
      if let project = directory.project(id) {
        if let problem = project.problem {
          ProjectTrouble(name: project.name, problem: problem)
        } else {
          MainWindow(session: session, window: window)
        }
      } else {
        missing.modifier(ProjectExit())
      }
    }
  }

  private var missing: some View {
    ContentUnavailableView {
      Label("이 프로젝트를 볼 수 없어요", systemImage: "person.crop.circle.badge.questionmark")
    } description: {
      Text("팀에서 빠졌거나 없어진 프로젝트예요. 다시 들어오려면 팀에 있는 사람에게 초대 코드를 받아요.")
    } actions: {
      Button("프로젝트 목록 보기", action: showList).mainButton()
    }
  }
}
