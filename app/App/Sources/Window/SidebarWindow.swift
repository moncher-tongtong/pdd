import SwiftUI

/// 왼쪽에서 화면을 고르고 오른쪽에서 봐요.
struct SidebarWindow: View {
  let session: Session
  let workspace: Workspace

  var body: some View {
    NavigationSplitView {
      Sidebar(session: session, workspace: workspace)
        .navigationSplitViewColumnWidth(min: 200, ideal: 240, max: 320)
    } detail: {
      PageView(spot: workspace.trail.current, session: session, workspace: workspace)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Theme.surface)
        .bareToolbar()
        .toolbar { TrailButtons(workspace: workspace) }
    }
  }
}
