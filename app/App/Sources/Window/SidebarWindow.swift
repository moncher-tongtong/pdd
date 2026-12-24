import SwiftUI

/// 왼쪽에서 화면을 고르고 오른쪽에서 봐요.
struct SidebarWindow: View {
  let session: Session
  let window: WindowDesk

  var body: some View {
    NavigationSplitView {
      Sidebar(session: session, window: window, project: window.project)
        .navigationSplitViewColumnWidth(min: 200, ideal: 240, max: 320)
    } detail: {
      PageView(spot: window.trail.current, session: session, window: window)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Theme.surface)
        .bareToolbar()
        .toolbar { TrailButtons(window: window) }
    }
  }
}
