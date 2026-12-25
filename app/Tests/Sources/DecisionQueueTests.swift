import Foundation
import PDDApi
import Testing
@testable import PDD

@MainActor
struct DecisionQueueTests {
  private typealias Task = Components.Schemas.TaskDto

  private let fake: FakeServer = .init()

  private func queue(_ others: [String: [Task]] = [:]) async throws -> DecisionQueue {
    try fake.answer(tasks: [.fixture()], and: others)
    let queue = DecisionQueue(fake.server)
    await queue.list.refresh()
    return queue
  }

  @Test
  func `확정하면 목록을 다시 받아서 끝난 결정으로 옮겨져요`() async throws {
    let queue = try await queue()
    let approved = Task.fixture(state: .approved)
    try fake.answer("postVote", status: 201, with: approved)
    try fake.answer(tasks: [approved])
    await queue.send(.approve, to: .init("a"))
    #expect(queue.list.value?.mine == [])
    #expect(queue.list.value?.closed.map(\.id) == [.init("a")])
    #expect(queue.decision(.init("a"))?.state == .approved)
  }

  @Test
  func `읽지 못한 프로젝트가 있으면 서버가 알린 말을 목록과 함께 받아요`() async throws {
    let queue = try await queue()
    #expect(queue.list.value?.problem == nil)
    let problem = "불러오지 못해서 빠진 프로젝트가 있어요: Cafe"
    try fake.answer(tasks: [.fixture()], problem: problem)
    await queue.list.refresh()
    #expect(queue.list.value?.problem == problem)
    #expect(queue.list.value?.mine.count == 1)
  }

  @Test
  func `두 프로젝트에 id가 같은 결정이 있어도 고른 프로젝트의 것을 읽고 그 프로젝트에 보내요`() async throws {
    let queue = try await queue(["cafe": [.fixture(label: "메뉴 늘리기")]])
    let there = Decision.ID(project: "cafe", id: "a")
    #expect(queue.list.value?.mine.map(\.id) == [.init("a"), there])
    await queue.feed(of: there).refresh()
    #expect(queue.decision(there)?.label == "메뉴 늘리기")
    try fake.answer("postVote", status: 201, with: Task.fixture(state: .approved))
    await queue.send(.approve, to: there)
    #expect(fake.address(of: "postVote")?.lastPathComponent == "cafe")
    #expect(queue.decision(there)?.state == .approved)
    #expect(queue.decision(.init("a"))?.state == .waiting)
  }

  @Test
  func `서버가 결정을 받지 않으면 그 까닭을 그대로 보여 주고 결정은 기다리는 채로 둬요`() async throws {
    let queue = try await queue()
    try fake.refuse("postVote", because: "이미 끝난 결정이에요.")
    await queue.send(.approve, to: .init("a"))
    #expect(queue.refusal == .init(id: .init("a"), reason: "이미 끝난 결정이에요."))
    #expect(queue.sending == nil)
    #expect(queue.decision(.init("a"))?.state == .waiting)
  }

  @Test
  func `돌려보낼 때는 확정하지 않는다는 것과 까닭을 함께 보내요`() async throws {
    let queue = try await queue()
    try fake.answer("postVote", status: 201, with: Task.fixture(state: .returned))
    await queue.send(.giveBack(reason: "너무 길어요"), to: .init("a"))
    let sent = try fake.received("postVote", as: Components.Schemas.VoteFormDto.self)
    #expect(sent == [.init(approve: false, note: "너무 길어요")])
  }
}
