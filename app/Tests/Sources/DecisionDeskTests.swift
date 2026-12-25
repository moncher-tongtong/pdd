import Foundation
import Observation
import PDDApi
import Testing
@testable import PDD

@MainActor
struct DecisionDeskTests {
  private typealias Task = Components.Schemas.TaskDto

  private let fake: FakeServer = .init()
  private let toaster: Toaster = .init()

  private func desk(_ tasks: [Task]) async throws -> DecisionDesk {
    try fake.answer(tasks: tasks)
    let desk = DecisionDesk(queue: DecisionQueue(fake.server), toaster: toaster)
    await desk.queue.list.refresh()
    desk.settle()
    try await open(on: desk)
    return desk
  }

  /// 화면은 고른 결정을 하나 따로 받고, 받을 때마다 맞춰요.
  private func open(on desk: DecisionDesk) async throws {
    try await desk.queue.feed(of: #require(desk.selection)).refresh()
    desk.settle()
  }

  /// 보낸 뒤에 서버가 내놓을 결정이에요.
  private func answer(vote task: Task, leaving tasks: [Task]) throws {
    try fake.answer("postVote", status: 201, with: task)
    try fake.answer(tasks: tasks)
  }

  private let ask = Components.Schemas.PrdAskDto(
    id: "ask",
    question: "몇 번부터 바꿀까요?",
    why: "정하지 않았어요",
    suggestion: "5번",
  )

  @Test
  func `결정하면 목록에서 그 자리에 온 다음 결정으로 넘어가요`() async throws {
    let desk = try await desk([.fixture(id: "a"), .fixture(id: "b"), .fixture(id: "c")])
    desk.select(.init("b"))
    try await open(on: desk)
    try answer(
      vote: .fixture(id: "b", state: .approved),
      leaving: [.fixture(id: "a"), .fixture(id: "c")],
    )
    await desk.approve()
    #expect(desk.shown.map(\.id.id) == ["a", "c"])
    #expect(desk.selection == .init("c"))
    try await open(on: desk)
    try answer(vote: .fixture(id: "c", state: .approved), leaving: [.fixture(id: "a")])
    await desk.approve()
    #expect(desk.selection == .init("a"))
    #expect(toaster.toast?.spot == Spot(page: .decisions, item: "c"))
  }

  @Test
  func `잇달아 확정해도 막 넘어온 결정까지 보내지 않아요`() async throws {
    let desk = try await desk([.fixture(id: "a"), .fixture(id: "b")])
    await desk.queue.feed(of: .init("b")).refresh()
    try answer(vote: .fixture(id: "a", state: .approved), leaving: [.fixture(id: "b")])
    async let approval: Void = desk.approve()
    for await selection in Observations({ desk.selection }) where selection == .init("b") {
      break
    }
    #expect(!desk.canApprove)
    await approval
    #expect(desk.canApprove)
  }

  @Test
  func `목록에 있는 것만 보고 보내지 않게, 고른 결정을 받을 때까지 기다려요`() async throws {
    let desk = try await desk([.fixture(id: "a"), .fixture(id: "b", label: "소리 끄기")])
    desk.move(by: 1)
    #expect(desk.current?.label == "소리 끄기")
    #expect(!desk.canDecide)
    try await open(on: desk)
    #expect(desk.canDecide)
  }

  @Test
  func `물음을 돌려보내면 넘어가지 않고 그 자리에서 대화를 펼쳐요`() async throws {
    let desk = try await desk([.fixture(id: "a", ask: ask), .fixture(id: "b")])
    try answer(
      vote: .fixture(id: "a", state: .returned, ask: ask),
      leaving: [.fixture(id: "b")],
    )
    desk.reasons[.init("a")] = "먼저 대화해서 정해요"
    await desk.giveBack()
    #expect(desk.current?.id == .init("a"))
    #expect(desk.panel.isShowing(.chat))
  }

  @Test
  func `돌려보낸 PRD가 마지막 결정이면 AI가 고치는 것을 볼 수 있게 남아요`() async throws {
    let desk = try await desk([.fixture(id: "a"), .fixture(id: "b")])
    try answer(vote: .fixture(id: "a", state: .returned), leaving: [.fixture(id: "b")])
    desk.reasons[.init("a")] = "소리도 적어 주세요"
    await desk.giveBack()
    #expect(desk.selection == .init("b"))
    try await open(on: desk)
    try answer(vote: .fixture(id: "b", state: .returned), leaving: [])
    desk.reasons[.init("b")] = "소리도 적어 주세요"
    await desk.giveBack()
    #expect(desk.current?.id == .init("b"))
  }

  @Test
  func `돌려보내지 못하면 적은 까닭이 남고, 보내고 나면 지워져요`() async throws {
    let desk = try await desk([.fixture(id: "a", kind: .merge)])
    desk.reasons[.init("a")] = "버튼을 더 크게 해 주세요"
    fake.fail("postVote", with: URLError(.timedOut))
    await desk.giveBack()
    #expect(desk.reasons[.init("a")] == "버튼을 더 크게 해 주세요")
    try answer(vote: .fixture(id: "a", kind: .merge, state: .returned), leaving: [])
    await desk.giveBack()
    #expect(desk.reasons[.init("a")] == nil)
  }

  @Test
  func `새 결정이 위에 올라와도 읽고 있던 결정과 적던 답을 그대로 둬요`() async throws {
    let desk = try await desk([.fixture(id: "a", ask: ask)])
    desk.write("3번", to: .init("a"))
    try fake.answer(tasks: [.fixture(id: "b"), .fixture(id: "a", ask: ask)])
    await desk.queue.list.refresh()
    desk.settle()
    #expect(desk.current.map(desk.answer) == "3번")
  }

  @Test
  func `읽던 결정을 서버가 거두면 그 자리에 남고, 새로 올라온 결정으로 이어 봐요`() async throws {
    let desk = try await desk([.fixture(id: "a"), .fixture(id: "b")])
    try fake.answer(tasks: [.fixture(id: "b")])
    try fake.answer(
      "getTask",
      in: FakeServer.project,
      of: "a",
      with: Task.fixture(state: .withdrawn),
    )
    await desk.queue.list.refresh()
    try await open(on: desk)
    #expect(desk.current?.state == .withdrawn)
    let renewed = Task.fixture(id: "c")
    try fake.answer(tasks: [.fixture(id: "b"), renewed])
    try fake.answer("getTask", in: FakeServer.project, of: "a", with: renewed)
    await desk.queue.list.refresh()
    try await open(on: desk)
    #expect(desk.selection == .init("c"))
    #expect(desk.position == 1)
    #expect(desk.canDecide)
    desk.open(.closed)
    desk.show(.init("a"))
    #expect(desk.selection == .init("c"))
    #expect(desk.tab == .mine)
    #expect(desk.position == 1)
  }

  @Test
  func `읽던 결정이 지워지면 맨 위의 결정을 봐요`() async throws {
    let desk = try await desk([.fixture(id: "a"), .fixture(id: "b")])
    desk.select(.init("gone"))
    try fake.refuse("getTask", status: 404, because: "결정을 찾을 수 없어요.")
    try await open(on: desk)
    #expect(desk.selection == .init("a"))
  }

  @Test
  func `답을 비우면 정할 수 없지만 돌려보낼 수는 있어요`() async throws {
    let desk = try await desk([.fixture(ask: ask)])
    #expect(desk.canApprove)
    desk.write(" ", to: .init("a"))
    #expect(!desk.canApprove)
    #expect(desk.canDecide)
  }

  @Test
  func `끝난 결정을 열면 들어 있는 묶음으로 옮겨 가요`() async throws {
    let closed = Task.fixture(id: "b", state: .approved, ask: ask)
    let desk = try await desk([.fixture(id: "a"), closed])
    desk.show(.init("b"))
    #expect(desk.tab == .closed)
    #expect(desk.selection == .init("b"))
  }

  @Test
  func `목록의 끝에서는 더 내려가지 않아요`() async throws {
    let desk = try await desk([.fixture(id: "a"), .fixture(id: "b")])
    desk.move(by: 1)
    desk.move(by: 1)
    #expect(desk.selection == .init("b"))
  }
}
