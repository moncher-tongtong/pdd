import SwiftUI

/// 한 자리의 화면이에요. 탭 배치에서는 여러 자리가 함께 떠 있어서 볼 자리를 받아요.
struct PageView: View {
  let spot: Spot
  let session: Session
  let workspace: Workspace

  var body: some View {
    switch spot.page {
    case .decisions: DecisionsScreen(workspace: workspace, opened: spot.item)
    case .ideas: IdeasScreen(workspace: workspace, opened: spot.item)
    case .requests: RequestsScreen(workspace: workspace, opened: spot.item)
    case .features: FeaturesScreen(workspace: workspace, productId: spot.item)
    case .map: MapScreen(workspace: workspace)
    case .settings: SettingsScreen(session: session, workspace: workspace, opened: spot.item)
    }
  }
}
