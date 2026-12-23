import Foundation
import Testing
@testable import PDD

struct WithinTests {
  @Test
  func `잠든 컴퓨터처럼 답하지 않으면 정해 둔 만큼만 기다리고, 잠들었을 수 있다고 알려요`() async {
    let failure = await #expect(throws: URLError.self) {
      try await within(.milliseconds(50)) { try await Task.sleep(for: .seconds(30)) }
    }
    #expect(failure?.reason == "서버가 답하지 않아요. 서버가 있는 컴퓨터가 잠들었을 수 있어요.")
  }

  @Test
  func `시간 안에 온 답과 오류는 그대로 돌려줘요`() async throws {
    #expect(try await within(.seconds(30)) { "답" } == "답")
    await #expect(throws: URLError(.cannotConnectToHost)) {
      try await within(.seconds(30)) { throw URLError(.cannotConnectToHost) }
    }
  }
}
