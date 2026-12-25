import Foundation
import Testing
@testable import PDD

struct WithinTests {
  @Test
  func `답도 오류도 오지 않으면 정해 둔 만큼만 기다리고, 서버가 답하지 않는다고 알려요`() async {
    let failure = await #expect(throws: URLError.self) {
      try await within(.milliseconds(50)) { try await Task.sleep(for: .seconds(30)) }
    }
    #expect(failure?.reason == "서버가 응답하지 않아요.")
  }

  @Test
  func `시간 안에 온 답과 오류는 그대로 돌려줘요`() async throws {
    #expect(try await within(.seconds(30)) { "답" } == "답")
    await #expect(throws: URLError(.cannotConnectToHost)) {
      try await within(.seconds(30)) { throw URLError(.cannotConnectToHost) }
    }
  }
}
