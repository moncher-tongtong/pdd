import PDDApi
import SwiftUI

/// 이벤트를 원격에서 센 값이에요. 센 것이 없으면 아무것도 보이지 않아요.
struct MetricLine: View {
  let metrics: [Components.Schemas.MetricDto]

  var body: some View {
    if !metrics.isEmpty {
      Text(
        metrics.map { "\($0.label) \($0.value.formatted())" }.joined(separator: " · ")
      )
      .monospacedDigit()
    }
  }
}
