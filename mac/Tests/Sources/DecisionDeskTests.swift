import PDDApi
import Testing
@testable import PDD

@MainActor
struct DecisionDeskTests {
  private func desk(_ decisions: [Decision]) async -> DecisionDesk {
    let desk = DecisionDesk(queue: DecisionQueue(source: FakeDecisions(decisions)))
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
  func `결정하면 목록에서 그 자리에 온 다음 결정으로 넘어가요`() async {
    let desk = await desk([.fixture(id: "a"), .fixture(id: "b"), .fixture(id: "c")])
    desk.select("b")
    await desk.approve()
    #expect(desk.shown.map(\.id) == ["a", "c"])
    #expect(desk.selection == "c")
    await desk.approve()
    #expect(desk.selection == "a")
    #expect(desk.receipt?.decision.id == "c")
  }

  @Test
  func `새 결정이 위에 올라와도 읽고 있던 결정과 적던 답을 그대로 둬요`() async {
    let source = FakeDecisions([.fixture(id: "a", ask: ask)])
    let desk = DecisionDesk(queue: DecisionQueue(source: source))
    await desk.queue.refresh()
    desk.selectFirstIfNeeded()
    desk.write("3번", to: "a")
    source.replace(with: [.fixture(id: "b"), .fixture(id: "a", ask: ask)])
    await desk.queue.refresh()
    desk.selectFirstIfNeeded()
    #expect(desk.current.map(desk.answer) == "3번")
  }

  @Test
  func `답을 비우면 정할 수 없지만 돌려보낼 수는 있어요`() async {
    let desk = await desk([.fixture(ask: ask)])
    #expect(desk.canApprove)
    desk.write(" ", to: "a")
    #expect(!desk.canApprove)
    #expect(desk.commands(matching: "").contains(.giveBack))
    #expect(!desk.commands(matching: "").contains(.approve))
  }

  @Test
  func `물음의 말로 찾으면 그 결정이 나오고, 열면 들어 있는 묶음으로 옮겨 가요`() async {
    let closed = Decision.fixture(id: "b", state: .approved, ask: ask)
    let desk = await desk([.fixture(id: "a"), closed])
    #expect(desk.commands(matching: "몇 번부터") == [.open(closed)])
    desk.show(closed)
    #expect(desk.tab == .closed)
    #expect(desk.selection == "b")
  }

  @Test
  func `목록의 끝에서는 더 내려가지 않아요`() async {
    let desk = await desk([.fixture(id: "a"), .fixture(id: "b")])
    desk.move(by: 1)
    desk.move(by: 1)
    #expect(desk.selection == "b")
  }
}
