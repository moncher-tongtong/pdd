import SwiftUI

/// 지난 시간이에요. 1초마다 올라가요.
struct ElapsedTime: View {
  /// 1970년부터 센 초예요.
  let since: Double

  var body: some View {
    TimelineView(.periodic(from: Date(timeIntervalSince1970: since), by: 1)) { context in
      Text(
        Duration.seconds(max(0, context.date.timeIntervalSince1970 - since)),
        format: .units(allowed: [.hours, .minutes, .seconds], width: .narrow),
      )
      .monospacedDigit()
    }
  }
}
