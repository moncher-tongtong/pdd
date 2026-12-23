import SwiftUI

/// 고른 화면이에요.
struct PageView: View {
  let session: Session
  let workspace: Workspace

  var body: some View {
    switch workspace.page {
    case .decisions: DecisionsScreen(desk: workspace.desk)
    case .ideas: IdeasScreen(workspace: workspace)
    case .requests: RequestsScreen(workspace: workspace)
    case .features: FeaturesScreen(workspace: workspace)
    case .map: MapScreen(desk: workspace.map).navigationTitle(Page.map.title)
    case .settings: SettingsScreen(session: session).navigationTitle(Page.settings.title)
    }
  }
}
