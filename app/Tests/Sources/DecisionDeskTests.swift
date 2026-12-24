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
    try fake.answer("getTasks", with: tasks)
    let desk = DecisionDesk(queue: DecisionQueue(client: fake.client), toaster: toaster)
    await desk.queue.refresh()
    desk.selectFirstIfNeeded()
    return desk
  }

  private let ask = Decision.Ask(
    id: "ask",
    question: "몇 번부터 바꿀까요?",
    why: "정하지 않았어요",
    suggestion: "5번",
  )

  @Test
  func `결정하면 목록에서 그 자리에 온 다음 결정으로 넘어가요`() async throws {
    let desk = try await desk([.fixture(id: "a"), .fixture(id: "b"), .fixture(id: "c")])
    desk.select("b")
    try fake.answer("postVote", status: 201, with: Task.fixture(id: "b", state: .approved))
    await desk.approve()
    #expect(desk.shown.map(\.id) == ["a", "c"])
    #expect(desk.selection == "c")
    try fake.answer("postVote", status: 201, with: Task.fixture(id: "c", state: .approved))
    await desk.approve()
    #expect(desk.selection == "a")
    #expect(toaster.toast?.spot == Spot(page: .decisions, item: "c"))
  }

  @Test
  func `잇달아 확정해도 막 넘어온 결정까지 보내지 않아요`() async throws {
    let desk = try await desk([.fixture(id: "a"), .fixture(id: "b")])
    try fake.answer("postVote", status: 201, with: Task.fixture(id: "a", state: .approved))
    async let approval: Void = desk.approve()
    for await selection in Observations({ desk.selection }) where selection == "b" {
      break
    }
    #expect(!desk.canApprove)
    await approval
    #expect(desk.canApprove)
  }

  @Test
  func `물음을 돌려보내면 넘어가지 않고 그 자리에서 대화를 펼쳐요`() async throws {
    let desk = try await desk([.fixture(id: "a", ask: ask), .fixture(id: "b")])
    try fake.answer(
      "postVote",
      status: 201,
      with: Task.fixture(id: "a", state: .returned, ask: ask),
    )
    await desk.giveBack("먼저 이야기해요")
    #expect(desk.current?.id == "a")
    #expect(desk.panel.isShowing(.chat))
  }

  @Test
  func `돌려보낸 PRD가 마지막 결정이면 AI가 고치는 것을 볼 수 있게 남아요`() async throws {
    let desk = try await desk([.fixture(id: "a"), .fixture(id: "b")])
    try fake.answer("postVote", status: 201, with: Task.fixture(id: "a", state: .returned))
    await desk.giveBack("소리도 적어 주세요")
    #expect(desk.selection == "b")
    try fake.answer("postVote", status: 201, with: Task.fixture(id: "b", state: .returned))
    await desk.giveBack("소리도 적어 주세요")
    #expect(desk.current?.id == "b")
  }

  @Test
  func `새 결정이 위에 올라와도 읽고 있던 결정과 적던 답을 그대로 둬요`() async throws {
    let desk = try await desk([.fixture(id: "a", ask: ask)])
    desk.write("3번", to: "a")
    try fake.answer("getTasks", with: [Task.fixture(id: "b"), .fixture(id: "a", ask: ask)])
    await desk.queue.refresh()
    desk.selectFirstIfNeeded()
    #expect(desk.current.map(desk.answer) == "3번")
  }

  @Test
  func `답을 비우면 정할 수 없지만 돌려보낼 수는 있어요`() async throws {
    let desk = try await desk([.fixture(ask: ask)])
    #expect(desk.canApprove)
    desk.write(" ", to: "a")
    #expect(!desk.canApprove)
    #expect(desk.canDecide)
  }

  @Test
  func `끝난 결정을 열면 들어 있는 묶음으로 옮겨 가요`() async throws {
    let closed = Task.fixture(id: "b", state: .approved, ask: ask)
    let desk = try await desk([.fixture(id: "a"), closed])
    desk.show("b")
    #expect(desk.tab == .closed)
    #expect(desk.selection == "b")
  }

  @Test
  func `목록의 끝에서는 더 내려가지 않아요`() async throws {
    let desk = try await desk([.fixture(id: "a"), .fixture(id: "b")])
    desk.move(by: 1)
    desk.move(by: 1)
    #expect(desk.selection == "b")
  }
}
