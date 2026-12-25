import PDDApi
import SwiftUI
import Testing
@testable import PDD

@MainActor
@Suite(.timeLimit(.minutes(1)))
struct ServerPlanTests {
  @Test
  func `확정할 서버 구성의 비용과 바뀐 값, 정한 까닭을 보여 줘요`() async throws {
    let fake = FakeServer()
    try fake.answer(tasks: [.fixture(id: "a", kind: .hosting, serverPlan: .twoServers)])
    let window = WindowDesk(fake)
    await window.desk.queue.list.refresh()
    window.desk.settle()
    try await window.desk.queue.feed(of: #require(window.desk.selection)).refresh()
    let decision = try #require(window.desk.current)
    let detail = DecisionDetail(decision: decision, window: window, project: window.project)
    let view = try await ViewWindow(detail.frame(width: 700, height: 900))
    defer { view.window.close() }
    let texts = try await (view.spoken() + view.written()).joined(separator: "\n")
    for text in ["월 약 $13.86", "전에는 월 약 $8.87", "2대", "하루 사용자를 3,000명으로", "확정하기"] {
      #expect(texts.contains(text), "\(text)")
    }
  }
}
