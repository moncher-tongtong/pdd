import SwiftUI

/// 왼쪽에서 볼 것을 고르고, 가운데에서 하나를 골라 오른쪽에서 결정해요.
struct MainWindow: View {
  @State private var queue: DecisionQueue
  @State private var selection: Decision.ID?

  init(server: URL) {
    _queue = State(initialValue: DecisionQueue(source: ServerDecisions(server: server)))
  }

  var body: some View {
    NavigationSplitView {
      Sidebar(mineCount: queue.mineCount)
        .navigationSplitViewColumnWidth(min: 180, ideal: 210)
    } content: {
      DecisionList(queue: queue, selection: $selection)
        .navigationSplitViewColumnWidth(min: 280, ideal: 330)
    } detail: {
      if let decision = selection.flatMap(queue.decision) {
        DecisionDetail(decision: decision, queue: queue).id(decision.id)
      } else {
        ContentUnavailableView("결정할 일을 골라요", systemImage: "tray")
      }
    }
    .task { await queue.watch() }
  }
}
