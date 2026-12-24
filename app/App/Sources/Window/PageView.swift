import PDDServerApi
import SwiftUI

/// 한 자리의 화면이에요. 탭 배치에서는 여러 자리가 함께 떠 있어서 볼 자리를 받아요.
struct PageView: View {
  let spot: Spot
  let session: Session
  let window: WindowDesk

  var body: some View {
    let id = spot.project ?? window.current
    Group {
      if
        spot.page.isInProject,
        let shown = window.workspace.project(id),
        let problem = shown.problem
      {
        ProjectTrouble(name: shown.name, problem: problem, workspace: window.workspace.id)
      } else {
        screen(of: window.project(id))
      }
    }
    // 화면이 들고 있던 것과 지켜보던 것까지 그 프로젝트의 것으로 새로 시작해요. 결정할 일은 모든 프로젝트의 것을 모아서 그대로 둬요.
    .id(spot.page == .decisions ? nil : id)
  }

  @ContentBuilder
  private func screen(of project: ProjectDesk) -> some View {
    switch spot.page {
    case .decisions: DecisionsScreen(window: window, opened: spot.decision)
    case .ideas: IdeasScreen(window: window, project: project, opened: spot.item)
    case .requests: RequestsScreen(window: window, project: project, opened: spot.item)
    case .features: FeaturesScreen(window: window, project: project, productId: spot.item)
    case .map: MapScreen(window: window, project: project)
    case .settings: SettingsScreen(
        session: session,
        window: window,
        project: project,
        opened: spot.item,
      )
    }
  }
}
