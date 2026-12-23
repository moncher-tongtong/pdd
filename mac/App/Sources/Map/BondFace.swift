import PDDApi
import SwiftUI

/// 기능 사이의 결합을 모은 선이에요.
struct BondFace: View {
  let bond: BondLine
  let isPicked: Bool
  let isLit: Bool

  var body: some View {
    let points = bond.points.map(\.point)
    LinkLine(
      sort: LinkSort(bond.kind.value1),
      points: points,
      color: isPicked || isLit ? Theme.accent : Theme.wire,
    )
    .contentShape(LinkPath(points: points).stroke(lineWidth: 16))
  }
}
