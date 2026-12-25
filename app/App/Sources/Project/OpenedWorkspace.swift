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
        missing(isArchived: directory.isArchived(project))
      }
    }
    .onChange(of: session.directory.value, initial: true) { _, directory in
      guard let directory, window?.keepUp(with: directory) != true else { return }
      if let emptied = directory.workspace(window?.workspace.id) {
        place = WindowPlace(workspace: emptied.id)
      } else {
        // 워크스페이스까지 볼 수 없게 됐으면 자리는 그대로 둬요. 그래야 그 프로젝트를 볼 수 없다고 알리고, 다시 볼 수 있을 때 열어요.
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
        place = WindowPlace(project: current)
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
          ? "프로젝트 목록의 ‘프로젝트 둘러보기’에서 복원할 수 있어요."
          : "내가 들어가 있지 않거나 없어진 프로젝트예요. 프로젝트 목록의 ‘프로젝트 둘러보기’에서 다시 들어갈 수 있어요. 거기에 없으면 이 프로젝트의 관리자에게 초대를 요청해 주세요."
      )
    } actions: {
      Button("프로젝트 목록 보기") { place = nil }.mainButton()
    }
  }

  /// 보던 워크스페이스의 프로젝트면 이 창에서 가고, 아니면 그 워크스페이스를 새로 열어요. 볼 수 없는 프로젝트가 멈춘 조직의 것일 수 있으면 까닭이 나오는 목록으로 가요.
  private func open() {
    guard let project, let directory = session.directory.value else { return }
    if let window, window.holds(project) {
      window.choose(project: project)
    } else if let workspace = directory.workspace(of: project) {
      window = WindowDesk(session: session, workspace: workspace, project: project)
    } else {
      window = nil
      if
        !directory.isArchived(project),
        directory.organizations.contains(where: { $0.problem != nil })
      {
        place = nil
      }
    }
  }
}
