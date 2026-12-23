import SwiftUI

/// 종류에 맞는 선과 화살촉이에요.
struct LinkLine: View {
  let sort: LinkSort
  let points: [CGPoint]
  let color: Color

  var body: some View {
    ZStack {
      LinkPath(points: points).stroke(color, style: sort.stroke)
      if sort == .data {
        ArrowHead(points: points).stroke(color, lineWidth: 1.5)
      } else {
        ArrowHead(points: points).fill(color)
      }
    }
  }
}
