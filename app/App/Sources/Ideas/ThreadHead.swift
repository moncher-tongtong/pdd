import SwiftUI

/// 누가 언제 무엇을 했는지예요.
struct ThreadHead: View {
  let name: String
  var deed = ""
  /// 1970년부터 센 초예요. 서버가 때를 알려 주지 않는 일이면 없어요.
  var at: Double?

  var body: some View {
    TextRow(spacing: 6) {
      Text(name).fontWeight(.medium)
      if !deed.isEmpty {
        Text(deed).foregroundStyle(.secondary)
      }
      if let at {
        AgoText(date: Date(timeIntervalSince1970: at))
      }
    }
    .font(.callout)
  }
}
