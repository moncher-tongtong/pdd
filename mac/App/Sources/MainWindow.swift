import SwiftUI

/// 왼쪽에서 볼 것을 고르고, 가운데에서 하나를 골라 오른쪽에서 결정해요.
struct MainWindow: View {
  let address: ServerAddress
  @State private var desk: DecisionDesk

  init(address: ServerAddress) {
    self.address = address
    _desk = State(initialValue: DecisionDesk(
      queue: DecisionQueue(source: ServerDecisions(server: address.url))
    ))
  }

  var body: some View {
    NavigationSplitView {
      Sidebar(address: address, desk: desk)
        .navigationSplitViewColumnWidth(min: 190, ideal: 210, max: 260)
    } detail: {
      HStack(spacing: 0) {
        DecisionList(desk: desk).frame(width: 330)
        Theme.hairline.frame(width: 1).ignoresSafeArea()
        DetailColumn(desk: desk)
      }
      .background(Theme.surface)
      .navigationTitle("결정할 일")
      .toolbarBackgroundVisibility(.hidden, for: .windowToolbar)
    }
    .containerBackground(Theme.surface, for: .window)
    .overlay(alignment: .top) {
      if desk.showsCommands {
        CommandPalette(desk: desk)
      }
    }
    .overlay(alignment: .bottomTrailing) {
      if let receipt = desk.receipt {
        ReceiptToast(receipt: receipt, desk: desk)
      }
    }
    .animation(.snappy(duration: 0.18), value: desk.showsCommands)
    .animation(.snappy, value: desk.receipt)
    .focusedSceneValue(desk)
    .task { await desk.queue.watch() }
    .onChange(of: desk.shown.first?.id) { desk.selectFirstIfNeeded() }
  }
}
