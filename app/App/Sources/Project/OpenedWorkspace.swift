import PDDServerApi
import SwiftUI

/// 고른 프로젝트가 든 워크스페이스의 창이에요. 로그인이 풀려도 보던 것과 적던 것을 들고 있어서, 같은 사람이 돌아오면 이어 써요.
struct OpenedWorkspace: View {
  let session: Session
  /// 앱을 다시 켰을 때 돌아올 자리예요. 창 안에서 프로젝트를 바꾸면 따라가고, 밖에서 바꾸면 창이 따라가요.
  @Binding var place: WindowPlace?
  @State private var window: WindowDesk?

  private var project: String? {
    place?.project
  }

  var body: some View {
    Entrance(session: session) { directory in
      if let window {
        MainWindow(session: session, window: window).id(ObjectIdentifier(window))
      } else if directory.project(project) == nil {
        missing(isArchived: directory.isArchived(project)).modifier(ProjectExit())
      }
    }
    .onChange(of: session.directory.value, initial: true) { _, directory in
      guard let directory else { return }
      if let window {
        if !window.keepUp(with: directory) {
          place = place.map { WindowPlace(server: $0.server, workspace: window.workspace.id) }
        }
      } else {
        open()
      }
    }
    .onChange(of: project) {
      if project != window?.current {
        open()
      }
    }
    .onChange(of: window?.current) { _, current in
      if let current {
        place?.project = current
      }
    }
  }

  private func missing(isArchived: Bool) -> some View {
    ContentUnavailableView {
      if isArchived {
        Label("보관한 프로젝트예요", systemImage: "archivebox")
      } else {
        Label("이 프로젝트를 볼 수 없어요", systemImage: "person.crop.circle.badge.questionmark")
      }
    } description: {
      Text(
        isArchived
          ? "프로젝트 목록에서 둘러보면 되살릴 수 있어요."
          : "빠졌거나 없어진 프로젝트예요. 다시 들어오려면 프로젝트 목록에서 둘러보고, 거기에 없으면 이 프로젝트의 관리자에게 부탁해요."
      )
    } actions: {
      Button("프로젝트 목록 보기") { place?.project = nil }.mainButton()
    }
  }

  /// 보던 워크스페이스의 프로젝트면 이 창에서 가고, 아니면 그 워크스페이스를 새로 열어요.
  private func open() {
    guard let project else { return }
    if let window, window.holds(project) {
      window.choose(project: project)
    } else {
      window = session.directory.value?.workspace(of: project).map {
        WindowDesk(session: session, workspace: $0, project: project)
      }
    }
  }
}
