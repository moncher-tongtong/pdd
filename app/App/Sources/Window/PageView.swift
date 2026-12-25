import PDDServerApi
import SwiftUI

/// 한 자리의 화면이에요. 탭 배치에서는 여러 자리가 함께 떠 있어서 볼 자리를 받아요.
struct PageView: View {
  let spot: Spot
  let session: Session
  let window: WindowDesk

  var body: some View {
    let id = spot.project ?? window.current
    screen(of: window.project(id))
      // 화면이 들고 있던 것과 지켜보던 것까지 그 프로젝트의 것으로 새로 시작해요. 결정할 일은 모든 프로젝트의 것을 모아서 그대로 둬요.
      .id(spot.page == .decisions ? nil : id)
      .safeAreaBar(edge: .top, spacing: 0) {
        MacNotice(project: worked.flatMap(window.workspace.project), window: window)
        if spot.page == .map || spot.page == .features {
          MapSyncNotice(project: worked.flatMap(window.workspace.project), window: window)
        }
      }
  }

  /// 보고 있는 내용이 어느 프로젝트의 것인지예요. 결정할 일은 프로젝트가 여럿이면 연 결정의 것이고, 설정에서는 알리지 않아요.
  private var worked: String? {
    switch spot.page {
    case .settings: nil
    case .decisions where window.workspace.showsProjects: window.desk.selection?.project
    default: spot.project ?? window.current
    }
  }

  /// 묶음을 고르지 않고 설정에 들어오면 첫 묶음이 보여요. 첫 묶음을 다른 자리로 세면 뒤로 가도 그대로 보여요.
  private func open(_ section: SettingsSection) {
    if section == .account, window.arrangement == .sidebar {
      window.go(to: .settings)
    } else {
      window.open(section.id, on: .settings)
    }
  }

  @ContentBuilder
  private func screen(of project: ProjectDesk) -> some View {
    switch spot.page {
    case .decisions: DecisionsScreen(window: window, opened: spot.decision)
    case .ideas: IdeasScreen(window: window, project: project, opened: spot.item)
    case .requests: RequestsScreen(window: window, project: project, opened: spot.item)
    case .release: ReleaseScreen(window: window, project: project)
    case .features: FeaturesScreen(window: window, project: project, productId: spot.item)
    case .map: MapScreen(window: window, project: project)
    case .settings: SettingsScreen(
        session: session,
        place: WindowPlace(project: project.live.project),
        project: project,
        arrangement: window.arrangement,
        opened: spot.item,
        open: open,
      )
    }
  }
}
