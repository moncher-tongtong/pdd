import SwiftUI

/// 보여 줄 결정이 없을 때 그 까닭을 알려요.
struct DecisionListNotice: View {
  let decisions: [Decision]?
  let problem: String?

  var body: some View {
    if let decisions {
      if decisions.isEmpty {
        ContentUnavailableView("지금 결정할 일이 없어요", systemImage: "checkmark.circle")
      }
    } else if let problem {
      ContentUnavailableView(
        "연결 안 됨",
        systemImage: "wifi.exclamationmark",
        description: Text(problem),
      )
    } else {
      ProgressView()
    }
  }
}
