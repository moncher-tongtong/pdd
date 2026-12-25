import CoreGraphics

final class HandQA: Scenario {
  override func setUp() async throws {
    try await super.setUp()
    try await phone.open()
    try await phone.press("나머지")
  }

  func test_지도를_벌리고_끌어요() async throws {
    try await phone.press("지도")
    try await phone.changes("지도") { try await phone.pinch("지도", by: 3) }
    try await phone.changes("지도") { try await phone.pinch("지도", by: 0.4) }
    try await phone.changes("지도") {
      try await phone.drag("지도", from: CGPoint(x: 0.5, y: 0.7), to: CGPoint(x: 0.5, y: 0.3))
    }
    try await phone.changes("지도") { try await phone.doublePress("지도") }
  }

  func test_돌리고_그리고_밀어요() async throws {
    try await phone.press("그리기")
    try await phone.shows("배율 1.0")
    try await phone.pinch("사진", by: 2)
    try await phone.hides("배율 1.0")
    try await phone.rotate("사진", by: 45)
    try await phone.hides("각도 0")
    try await phone.changes("도화지") {
      try await phone.drag("도화지", from: CGPoint(x: 0.1, y: 0.1), to: CGPoint(x: 0.9, y: 0.9))
      try await phone.drag("도화지", from: CGPoint(x: 0.9, y: 0.1), to: CGPoint(x: 0.1, y: 0.9))
    }
    try await phone.shows("선 2개")
    try await phone.slide("소리", to: 0.7)
    try await phone.hides("소리 0.0")
    try await phone.hold("안 누름")
    try await phone.shows("길게 누름")
    try await phone.doublePress("길게 누름")
    try await phone.shows("두 번 누름")
  }
}
