import SwiftUI

/// 목록의 줄 끝에 놓는 짧은 날짜예요.
struct DayText: View {
  /// 1970년부터 센 초예요.
  let at: Double

  private var date: Date {
    Date(timeIntervalSince1970: at)
  }

  var body: some View {
    Text(date, format: .dateTime.month(.defaultDigits).day())
      .font(.subheadline)
      .foregroundStyle(.secondary)
      .monospacedDigit()
      .frame(width: 44, alignment: .trailing)
      .help(date.formatted(date: .long, time: .shortened))
  }
}
