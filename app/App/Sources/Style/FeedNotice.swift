import SwiftUI

/// 서버에서 받은 것을 보여 줄 수 없을 때 그 까닭을 알려요.
struct FeedNotice: View {
  /// 받지 못하고 있는 까닭이에요. 없으면 받는 중이에요.
  let problem: String?

  var body: some View {
    Group {
      if let problem {
        ContentUnavailableView(
          "불러오지 못했어요",
          systemImage: "wifi.exclamationmark",
          description: Text(problem),
        )
      } else {
        ProgressView().controlSize(.small)
      }
    }
    .frame(maxWidth: .infinity, maxHeight: .infinity)
  }
}
