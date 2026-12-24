import SwiftUI

/// 얼마나 전인지예요. 가리키면 정확한 때가 나와요.
struct AgoText: View {
  let date: Date

  var body: some View {
    Text(date, format: .relative(presentation: .named))
      .foregroundStyle(.secondary)
      .help(date.formatted(date: .long, time: .shortened))
  }
}
