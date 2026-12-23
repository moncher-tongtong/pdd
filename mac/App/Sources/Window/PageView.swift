import SwiftUI

/// 고른 화면이에요.
struct PageView: View {
  let session: Session
  let workspace: Workspace

  var body: some View {
    switch workspace.page {
    case .decisions: DecisionsScreen(workspace: workspace)
    case .ideas: IdeasScreen(workspace: workspace)
    case .requests: RequestsScreen(workspace: workspace)
    case .features: FeaturesScreen(workspace: workspace)
    case .map: MapScreen(workspace: workspace)
    case .settings: SettingsScreen(session: session, workspace: workspace)
    }
  }
}
