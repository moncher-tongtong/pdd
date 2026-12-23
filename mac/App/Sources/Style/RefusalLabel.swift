import SwiftUI

/// 서버가 받지 않은 까닭이에요. 받지 않은 일이 없으면 아무것도 보여 주지 않아요.
struct RefusalLabel: View {
  let reason: String?

  var body: some View {
    if let reason {
      Label(reason, systemImage: "exclamationmark.triangle")
        .foregroundStyle(Theme.returned)
        .fixedSize(horizontal: false, vertical: true)
    }
  }
}
