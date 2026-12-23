import SwiftUI

/// 서버와 끊긴 동안 보이는 것이 옛것일 수 있다고 알려요.
struct ConnectionNotice: View {
  let status: Live.Status

  var body: some View {
    if case .lost(let reason) = status {
      HStack(spacing: 8) {
        ProgressView().controlSize(.mini).frame(width: 16)
        Text("다시 잇고 있어요")
      }
      .font(.callout)
      .foregroundStyle(.secondary)
      .padding(.horizontal, 8)
      .padding(.vertical, 5)
      .help(reason)
    }
  }
}
