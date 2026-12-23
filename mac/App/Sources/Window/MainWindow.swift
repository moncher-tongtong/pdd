import SwiftUI

/// 왼쪽에서 화면을 고르고 오른쪽에서 봐요.
struct MainWindow: View {
  let session: Session
  @State private var workspace: Workspace

  init(session: Session) {
    self.session = session
    _workspace = State(initialValue: Workspace(server: session.server))
  }

  private var desk: DecisionDesk {
    workspace.desk
  }

  var body: some View {
    NavigationSplitView {
      Sidebar(session: session, workspace: workspace)
        .navigationSplitViewColumnWidth(min: 200, ideal: 236, max: 300)
    } detail: {
      Group {
        switch workspace.page {
        case .decisions:
          HStack(spacing: 0) {
            DecisionList(desk: desk, isTyping: workspace.showsCommands).frame(width: 330)
            Theme.hairline.frame(width: 1).ignoresSafeArea()
            DetailColumn(desk: desk)
          }

        case .map:
          MapScreen(desk: workspace.map)

        case .settings:
          SettingsScreen(session: session)
        }
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity)
      .background(Theme.surface)
      .navigationTitle(workspace.page.title)
      .toolbarBackgroundVisibility(.hidden, for: .windowToolbar)
    }
    .overlay(alignment: .top) {
      if workspace.showsCommands {
        CommandPalette(workspace: workspace)
      }
    }
    .overlay(alignment: .bottomTrailing) {
      if let receipt = desk.receipt {
        ReceiptToast(receipt: receipt, workspace: workspace)
      }
    }
    .animation(.snappy(duration: 0.18), value: workspace.showsCommands)
    .animation(.snappy, value: desk.receipt)
    .focusedSceneValue(workspace)
    .task { await workspace.live.run() }
    .task { await desk.queue.follow(workspace.live) }
    .task { await workspace.map.feed.follow(workspace.live) }
    .onChange(of: desk.shown.first?.id) { desk.selectFirstIfNeeded() }
  }
}
