import PDDApi
import SwiftUI

/// 결정의 상태를 작은 원 하나로 보여 줘요. 기다리는 결정은 모인 만큼 차올라요.
struct StatusGlyph: View {
  let state: Decision.State
  /// 필요한 결정 가운데 모인 몫이에요. 0부터 1까지예요.
  var progress = 0.0

  var body: some View {
    Group {
      switch state {
      case .waiting:
        Circle()
          .strokeBorder(Theme.waiting, lineWidth: 1.5)
          .overlay {
            Pie(progress: progress).fill(Theme.waiting).padding(3.5)
          }

      case .approved: Mark(symbol: "checkmark", color: Theme.accent)

      case .returned: Mark(symbol: "arrow.uturn.backward", color: Theme.returned)

      case .withdrawn: Mark(symbol: "xmark", color: .secondary)
      }
    }
    .frame(width: 14, height: 14)
    .accessibilityLabel(state.label)
  }
}

private struct Mark: View {
  let symbol: String
  let color: Color

  var body: some View {
    Circle().fill(color).overlay {
      Image(systemName: symbol)
        .font(.system(size: 7, weight: .heavy))
        .foregroundStyle(Theme.surface)
        .accessibilityHidden(true)
    }
  }
}

private struct Pie: Shape {
  let progress: Double

  func path(in rect: CGRect) -> Path {
    Path { path in
      let center = CGPoint(x: rect.midX, y: rect.midY)
      path.move(to: center)
      path.addArc(
        center: center,
        radius: rect.width / 2,
        startAngle: .degrees(-90),
        endAngle: .degrees(-90 + 360 * progress),
        clockwise: false,
      )
    }
  }
}
