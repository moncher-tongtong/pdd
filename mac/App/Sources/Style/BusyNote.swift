import SwiftUI

/// 에이전트나 서버가 하고 있는 일이에요.
struct BusyNote: View {
  let text: String
  /// 하기 시작한 때예요. 1970년부터 센 초예요.
  var since: Double?

  var body: some View {
    HStack(spacing: 6) {
      ProgressView().controlSize(.mini)
      Text(text)
      if let since {
        ElapsedTime(since: since).foregroundStyle(.tertiary)
      }
    }
    .foregroundStyle(.secondary)
    .lineLimit(1)
  }
}
