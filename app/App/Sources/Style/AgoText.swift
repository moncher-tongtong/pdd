import SwiftUI

/// 얼마나 전인지예요. 가리키면 정확한 때가 나와요.
struct AgoText: View {
  let date: Date

  var body: some View {
    TimelineView(.everyMinute) { _ in
      // 서버의 시계가 조금 빠르면 앞으로 올 때로 보여요.
      Text(
        date.timeIntervalSinceNow > -60
          ? "방금"
          : date.formatted(.relative(presentation: .named))
      )
    }
    .foregroundStyle(.secondary)
    .help(date.formatted(date: .long, time: .shortened))
  }
}
