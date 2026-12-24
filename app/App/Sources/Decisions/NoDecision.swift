import SwiftUI

/// 고른 결정이 없을 때 그 까닭과 할 일을 알려요.
struct NoDecision: View {
  let window: WindowDesk

  var body: some View {
    let desk = window.desk
    Group {
      if desk.queue.list.value == nil {
        FeedNotice(problem: desk.queue.list.problem)
      } else if desk.shown.isEmpty {
        ContentUnavailableView(
          desk.tab.emptyLabel,
          systemImage: Page.decisions.symbol,
          description: Text(desk.tab.emptyHint),
        )
      } else {
        ContentUnavailableView(
          "고른 결정이 없어요",
          systemImage: Page.decisions.symbol,
          description: Text("왼쪽에서 고르거나 J와 K로 오르내려요."),
        )
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity)
  }
}
