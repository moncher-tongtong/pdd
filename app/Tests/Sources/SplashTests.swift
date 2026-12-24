import SwiftUI
import Testing
@testable import PDD

@MainActor
struct SplashTests {
  private let rect: CGRect = .init(x: 10, y: 20, width: 714, height: 354)

  @Test
  func `다 쓴 글씨는 주어진 자리를 넘치지 않고 채워요`() {
    let bounds = Lettering(progress: 1).path(in: rect).boundingRect
    #expect(rect.insetBy(dx: -1, dy: -1).contains(bounds))
    #expect(bounds.insetBy(dx: -1, dy: -1).contains(rect))
  }

  @Test
  func `글씨는 왼쪽부터 써 나가요`() {
    let ends = [0.1, 0.5, 0.9].map { Lettering(progress: $0).path(in: rect).boundingRect.maxX }
    #expect(ends == ends.sorted())
    #expect(ends[0] < rect.midX)
  }

  @Test
  func `스플래시는 스스로 걷혀요`() async throws {
    var isOpening = true
    let binding = Binding { isOpening } set: { isOpening = $0 }
    let window = try await ViewWindow(Text("창").modifier(OpensWithSplash(isOpening: binding)))
    try await Task.sleep(for: .seconds(3))
    try await window.settle()
    #expect(!isOpening)
  }
}
