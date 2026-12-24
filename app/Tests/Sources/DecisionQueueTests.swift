import PDDApi
import Testing
@testable import PDD

@MainActor
struct DecisionQueueTests {
  private typealias Task = Components.Schemas.TaskDto

  private let fake: FakeServer = .init()

  private func queue() async throws -> DecisionQueue {
    try fake.answer("getTasks", with: [Task.fixture()])
    let queue = DecisionQueue(client: fake.client)
    await queue.refresh()
    return queue
  }

  @Test
  func `확정하면 다시 받지 않아도 끝난 결정으로 옮겨져요`() async throws {
    let queue = try await queue()
    try fake.answer("postVote", status: 201, with: Task.fixture(state: .approved))
    await queue.send(.approve, to: "a")
    #expect(queue.decisions?.map(\.state) == [.approved])
    #expect(queue.mineCount == 0)
  }

  @Test
  func `결정을 보내기 전에 요청한 목록이 늦게 와도 끝난 결정이 되살아나지 않아요`() async throws {
    let queue = try await queue()
    try fake.answer("postVote", status: 201, with: Task.fixture(state: .approved))
    fake.whileAnswering("getTasks") { await queue.send(.approve, to: "a") }
    await queue.refresh()
    #expect(queue.decisions?.map(\.state) == [.approved])
  }

  @Test
  func `서버가 결정을 받지 않으면 그 까닭을 그대로 보여 주고 결정은 기다리는 채로 둬요`() async throws {
    let queue = try await queue()
    try fake.refuse("postVote", because: "이미 끝난 결정이에요.")
    await queue.send(.approve, to: "a")
    #expect(queue.refusal == .init(id: "a", reason: "이미 끝난 결정이에요."))
    #expect(queue.sending == nil)
    #expect(queue.decisions?.map(\.state) == [.waiting])
  }

  @Test
  func `돌려보낼 때는 확정하지 않는다는 것과 까닭을 함께 보내요`() async throws {
    let queue = try await queue()
    try fake.answer("postVote", status: 201, with: Task.fixture(state: .returned))
    await queue.send(.giveBack(reason: "너무 길어요"), to: "a")
    let sent = try fake.received("postVote", as: Components.Schemas.VoteFormDto.self)
    #expect(sent == [.init(approve: false, note: "너무 길어요")])
  }
}
