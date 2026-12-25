import SwiftUI
import Testing
@testable import PDD

/// 서버가 앱을 새로 받으라고 답했을 때예요.
@MainActor
@Suite(.timeLimit(.minutes(1)))
struct OutdatedAppTests {
  private static let reason = "Nod 버전이 오래됐어요. 최신 버전으로 업데이트해 주세요."
  private let fake: FakeServer = .init()

  @Test
  func `들어가기 전에 앱이 오래됐다는 답을 받으면 까닭을 보여 주고 더 묻지 않아요`() async throws {
    try fake.refuse("getSession", status: 426, because: Self.reason)
    let session = Session(server: fake.server)
    await session.enter()
    #expect(session.problem == Self.reason)
    #expect(fake.receivedCount(of: "getSession") == 1)
  }

  @Test
  func `쓰던 중에 앱이 오래됐다는 답을 받으면 다시 잇고 있다고 하지 않고 서버의 말만 보여 줘요`() async throws {
    let window = try await ViewWindow(ConnectionNotice(status: .outdated(Self.reason)))
    #expect(try await window.written() == [Self.reason])
    window.window.close()
  }
}
