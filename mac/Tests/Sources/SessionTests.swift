import Foundation
import Observation
import PDDApi
import Testing
@testable import PDD

@MainActor
@Suite(.timeLimit(.minutes(1)))
struct SessionTests {
  private let fake: FakeServer = .init()

  private func answer(
    _ state: Components.Schemas.SessionState,
    to operation: String,
    status: Int = 200,
  ) throws {
    let visit = Session.Visit(state: .init(value1: state), project: "Shop", name: "민지")
    try fake.answer(operation, status: status, with: visit)
  }

  @Test
  func `보는 동안 로그인이 풀리면 로그인 화면으로 돌아가요`() async throws {
    try answer(.signedIn, to: "getSession")
    let session = Session(server: fake.server)
    async let _: Void = session.follow()
    for await visit in Observations({ session.visit }) where visit != nil {
      break
    }
    try answer(.signedOut, to: "getSession")
    try fake.refuse("getTasks", status: 401, because: "로그인해야 해요.")
    _ = try? await session.server.client.getTasks()
    for await visit in Observations({ session.visit }) where visit?.state.value1 == .signedOut {
      break
    }
  }

  @Test
  func `서버가 꺼져 있으면 까닭을 알리고, 다시 뜨면 이어서 들어가요`() async throws {
    fake.fail("getSession", with: URLError(.cannotConnectToHost))
    let session = Session(server: fake.server)
    async let _: Void = session.follow()
    for await problem in Observations({ session.problem }) where problem != nil {
      break
    }
    #expect(session.problem == "서버가 꺼져 있거나, 이 기기에 열려 있지 않아요.")
    try answer(.signedOut, to: "getSession")
    for await visit in Observations({ session.visit }) where visit != nil {
      break
    }
    #expect(session.problem == nil)
  }

  @Test
  func `틀린 칸이 여러 개면 까닭을 모두 보여 줘요`() async throws {
    let session = Session(server: fake.server)
    try fake.refuse("postAccount", because: ["$.name: 꼭 적어야 해요", "$.email: 꼭 적어야 해요"])
    await session.join(.init(email: "", password: "", name: ""))
    #expect(session.errand.refusal == "$.name: 꼭 적어야 해요\n$.email: 꼭 적어야 해요")
    #expect(session.visit == nil)
  }
}
