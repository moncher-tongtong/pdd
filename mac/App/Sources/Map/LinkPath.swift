import SwiftUI

/// 꺾이는 곳을 둥글린 선이에요.
struct LinkPath: Shape {
  let points: [CGPoint]

  func path(in _: CGRect) -> Path {
    Path { path in
      guard let first = points.first, let last = points.last else { return }
      path.move(to: first)
      for (corner, next) in zip(points.dropFirst(), points.dropFirst(2)) {
        path.addArc(tangent1End: corner, tangent2End: next, radius: 8)
      }
      path.addLine(to: last)
    }
  }
}
