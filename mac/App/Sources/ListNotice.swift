import SwiftUI

/// 보여 줄 결정이 없을 때 그 까닭을 알려요.
struct ListNotice: View {
  let desk: DecisionDesk

  var body: some View {
    if desk.queue.decisions == nil {
      if let problem = desk.queue.problem {
        ContentUnavailableView(
          "연결 안 됨",
          systemImage: "wifi.exclamationmark",
          description: Text(problem),
        )
      } else {
        ProgressView().controlSize(.small)
      }
    } else if desk.shown.isEmpty {
      Text(desk.tab.emptyLabel).foregroundStyle(.tertiary)
    }
  }
}
