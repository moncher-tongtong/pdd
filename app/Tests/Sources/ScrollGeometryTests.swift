import SwiftUI
import Testing
@testable import PDD

struct ScrollGeometryTests {
  @Test
  func `아래를 덮은 막대 위로 끝까지 내려야 남은 길이가 없어요`() {
    let covered = EdgeInsets(top: 0, leading: 0, bottom: 90, trailing: 0)
    let content = CGSize(width: 400, height: 1000)
    let screen = CGSize(width: 400, height: 300)

    let behindBar = ScrollGeometry(
      contentOffset: CGPoint(x: 0, y: 700),
      contentSize: content,
      contentInsets: covered,
      containerSize: screen,
    )
    let atEnd = ScrollGeometry(
      contentOffset: CGPoint(x: 0, y: 790),
      contentSize: content,
      contentInsets: covered,
      containerSize: screen,
    )

    #expect(behindBar.below == 90)
    #expect(atEnd.below == 0)
  }
}
