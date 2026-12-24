import SwiftUI

/// 맵의 상태가 언제 돌린 테스트의 결과인지예요.
struct TestTime: View {
  /// 1970년부터 센 초예요.
  let ranAt: Double?

  var body: some View {
    Group {
      if let ranAt {
        Text(
          "테스트 결과 \(Date(timeIntervalSince1970: ranAt), format: .dateTime.month().day().hour().minute())"
        )
      } else {
        Text("테스트 결과 없음")
      }
    }
    .font(.callout)
    .foregroundStyle(.secondary)
    .padding(.horizontal, 8)
  }
}
