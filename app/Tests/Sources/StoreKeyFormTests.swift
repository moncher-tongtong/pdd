import PDDApi
import SwiftUI
import Testing
@testable import PDD

@MainActor
@Suite(.timeLimit(.minutes(1)))
struct StoreKeyFormTests {
  @Test
  func `열쇠를 잇기 전에, 누가 승인 없이 심사에 내는지와 파일이 어느 Mac에 남는지 알려요`() async throws {
    let fake = FakeServer()
    let window = try await ViewWindow(
      StoreKeyForm(feed: Feed([]) { throw CancellationError() }, client: fake.client)
    )
    let text = try await window.written().joined(separator: "\n")
    for fact in ["게스트라도", "승인 없이", "다른 사람의 Mac일 수도", "남아 있으니", "키를 취소해 주세요"] {
      #expect(text.contains(fact), "\(fact)")
    }
    window.window.close()
  }
}
