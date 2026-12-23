import SwiftUI

/// 왼쪽에서 화면을 고르고 오른쪽에서 봐요.
struct MainWindow: View {
  let address: ServerAddress
  @State private var workspace: Workspace

  init(address: ServerAddress) {
    self.address = address
    _workspace = State(initialValue: Workspace(
      desk: DecisionDesk(queue: DecisionQueue(source: ServerDecisions(server: address.url))),
      map: MapDesk(feed: MapFeed(source: ServerMap(server: address.url))),
    ))
  }

  private var desk: DecisionDesk {
    workspace.desk
  }

  var body: some View {
    NavigationSplitView {
      Sidebar(address: address, workspace: workspace)
        .navigationSplitViewColumnWidth(min: 190, ideal: 210, max: 260)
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
        }
      }
      .frame(maxWidth: .infinity, maxHeight: .infinity)
      .background(Theme.surface)
      .navigationTitle(workspace.page.title)
      .toolbarBackgroundVisibility(.hidden, for: .windowToolbar)
    }
    .containerBackground(Theme.surface, for: .window)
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
    .task { await desk.queue.watch() }
    .task { await workspace.map.feed.follow() }
    .onChange(of: desk.shown.first?.id) { desk.selectFirstIfNeeded() }
  }
}
