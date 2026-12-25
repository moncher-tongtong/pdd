import SwiftUI

/// 서버와 끊긴 동안 보이는 것이 옛것일 수 있다고 알려요. 앱이 오래돼서 더 잇지 않으면 서버가 적은 까닭을 보여 줘요.
struct ConnectionNotice: View {
  let status: Live.Status

  var body: some View {
    if case .lost(let reason) = status {
      HStack(alignment: .firstTextBaseline, spacing: 8) {
        BusyMark().glyphColumn()
        VStack(alignment: .leading, spacing: 2) {
          Text("다시 연결하고 있어요")
          Text(reason).font(.caption)
            .fixedSize(horizontal: false, vertical: true)
        }
      }
      .font(.callout)
      .foregroundStyle(.secondary)
      .padding(.horizontal, 8)
      .padding(.vertical, 5)
    } else if case .outdated(let reason) = status {
      RefusalLabel(reason: reason)
        .font(.callout)
        .padding(.horizontal, 8)
        .padding(.vertical, 5)
    }
  }
}
