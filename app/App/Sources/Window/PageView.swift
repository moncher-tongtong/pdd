import SwiftUI

/// 한 자리의 화면이에요. 탭 배치에서는 여러 자리가 함께 떠 있어서 볼 자리를 받아요.
struct PageView: View {
  let spot: Spot
  let session: Session
  let window: WindowDesk

  var body: some View {
    let project = window.project
    switch spot.page {
    case .decisions: DecisionsScreen(window: window, project: project, opened: spot.item)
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
