import SwiftUI

/// 선의 끝에서 마지막 구간이 가는 쪽을 보는 화살촉이에요.
struct ArrowHead: Shape {
  let points: [CGPoint]

  func path(in _: CGRect) -> Path {
    guard let end = points.last, let before = points.dropLast().last else { return Path() }
    let angle = atan2(end.y - before.y, end.x - before.x)
    return Path { path in
      path.move(to: CGPoint(x: -7, y: -4))
      path.addLine(to: .zero)
      path.addLine(to: CGPoint(x: -7, y: 4))
    }
    .applying(CGAffineTransform(translationX: end.x, y: end.y).rotated(by: angle))
  }
}
