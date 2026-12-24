import SwiftUI

/// 왼쪽에서 화면을 고르고 오른쪽에서 봐요.
struct MainWindow: View {
  let session: Session
  @Bindable var workspace: Workspace
  @State private var takesKeys = true

  var body: some View {
    NavigationSplitView {
      Sidebar(session: session, workspace: workspace)
        .navigationSplitViewColumnWidth(min: 200, ideal: 240, max: 320)
    } detail: {
      PageView(spot: workspace.trail.current, session: session, workspace: workspace)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .background(Theme.surface)
        .toolbarBackgroundVisibility(.hidden, for: .windowToolbar)
        .toolbar { TrailButtons(workspace: workspace) }
    }
    .modifier(WindowKeys(workspace: workspace))
    .modifier(FollowsNotices(workspace: workspace))
    .disabled(workspace.showsCommands)
    .overlay(alignment: .top) {
      if workspace.showsCommands {
        CommandPalette(workspace: workspace)
      }
    }
    .overlay(alignment: .bottomTrailing) {
      if let toast = workspace.toaster.toast {
        ToastView(toast: toast, workspace: workspace).id(toast.id)
      }
    }
    .animation(.snappy(duration: 0.12), value: workspace.showsCommands)
    .animation(.snappy(duration: 0.2), value: workspace.toaster.toast?.id)
    .sheet(item: $workspace.composing) { ComposeSheet(composing: $0, workspace: workspace) }
    .onTakingKeys { takesKeys = $0 }
    .focusedSceneValue(takesKeys && !workspace.showsCommands ? workspace : nil)
    .focusedSceneValue(\.showsCommands, takesKeys ? $workspace.showsCommands : nil)
    .task { await workspace.follow() }
    .onChange(of: workspace.desk.shown.first?.id) { workspace.desk.selectFirstIfNeeded() }
  }
}
