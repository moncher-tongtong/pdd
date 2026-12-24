import SwiftUI

/// 붓을 떼지 않고 한 줄로 쓰는 앱의 이름 ‘nod’예요. 아이콘의 `n`도 이 글씨의 첫 글자예요.
@Animatable
struct Lettering: Shape {
  /// 글씨의 너비와 높이의 비율이에요.
  static let ratio = box.width / box.height

  private static let lineWidth = 24.0
  /// 붓의 굵기까지 담는 자리예요. 획은 (0, 0)에서 (690, 330) 사이를 지나요.
  private static let box = CGRect(x: 0, y: 0, width: 690, height: 330)
    .insetBy(dx: -lineWidth / 2, dy: -lineWidth / 2)

  private static let line = Path { path in
    path.move(to: CGPoint(x: 0, y: 330))
    path.addLine(to: CGPoint(x: 0, y: 130))
    path.addLine(to: CGPoint(x: 0, y: 230))
    path.addRelativeArc(
      center: .zero,
      radius: 100,
      startAngle: .degrees(180),
      delta: .degrees(180),
      transform: CGAffineTransform(translationX: 80, y: 230).scaledBy(x: 0.8, y: 1),
    )
    path.addLine(to: CGPoint(x: 160, y: 275))
    path.addRelativeArc(
      center: CGPoint(x: 215, y: 275),
      radius: 55,
      startAngle: .degrees(180),
      delta: .degrees(-90),
    )
    path.addLine(to: CGPoint(x: 330, y: 330))
    path.addRelativeArc(
      center: CGPoint(x: 330, y: 230),
      radius: 100,
      startAngle: .degrees(90),
      delta: .degrees(-360),
    )
    path.addLine(to: CGPoint(x: 590, y: 330))
    path.addRelativeArc(
      center: CGPoint(x: 590, y: 230),
      radius: 100,
      startAngle: .degrees(90),
      delta: .degrees(-450),
    )
    path.addLine(to: CGPoint(x: 690, y: 0))
    path.addLine(to: CGPoint(x: 690, y: 330))
  }

  /// 0이면 쓰기 전이고 1이면 다 쓴 거예요.
  var progress: Double

  func path(in rect: CGRect) -> Path {
    let scale = rect.width / Self.box.width
    return Self.line
      .trimmedPath(from: 0, to: progress)
      .strokedPath(StrokeStyle(lineWidth: Self.lineWidth, lineCap: .round, lineJoin: .round))
      .applying(
        CGAffineTransform(translationX: rect.minX, y: rect.minY)
          .scaledBy(x: scale, y: scale)
          .translatedBy(x: -Self.box.minX, y: -Self.box.minY)
      )
  }
}
