import SwiftUI

/// 상태를 작은 원 하나로 보여 줘요. 색을 구분하지 못해도 모양만으로 읽을 수 있어요.
struct StatusGlyph: View {
  enum Form {
    /// 아직 정해지지 않았어요.
    case dashed
    /// 하는 중이고, 0부터 1까지 찬 만큼 했어요.
    case pie(Double)
    /// 끝났거나 사람을 기다리며 멈춰서 심볼로 알려요.
    case mark(String)
  }

  let form: Form
  let color: Color
  let label: String
  @Fitted private var size = 14

  var body: some View {
    Group {
      switch form {
      case .dashed:
        Circle().strokeBorder(color, style: .init(lineWidth: 1.5, dash: [2, 2.1]))

      case .pie(let progress):
        Circle().strokeBorder(color, lineWidth: 1.5).overlay {
          Pie(progress: progress).fill(color).padding(size / 4)
        }

      case .mark(let symbol):
        Circle().fill(color).overlay {
          Image(systemName: symbol)
            .font(.system(size: size / 2, weight: .heavy))
            .foregroundStyle(Theme.surface)
            .accessibilityHidden(true)
        }
      }
    }
    .frame(width: size, height: size)
    .accessibilityElement()
    .accessibilityLabel(label)
    .help(label)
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
