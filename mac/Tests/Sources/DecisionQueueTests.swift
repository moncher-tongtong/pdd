import Foundation
import PDDApi
import Testing
@testable import PDD

@MainActor
struct DecisionQueueTests {
  @Test
  func `확정하면 다시 받지 않아도 끝난 결정으로 옮겨져요`() async {
    let queue = DecisionQueue(source: FakeDecisions([.fixture()]))
    await queue.refresh()
    await queue.send(.approve, to: "a")
    #expect(queue.decisions?.map(\.state) == [.approved])
    #expect(queue.mineCount == 0)
  }

  @Test
  func `결정을 보내기 전에 요청한 목록이 늦게 와도 끝난 결정이 되살아나지 않아요`() async {
    let source = FakeDecisions([.fixture()])
    let queue = DecisionQueue(source: source)
    await queue.refresh()
    source.whileFetching { await queue.send(.approve, to: "a") }
    await queue.refresh()
    #expect(queue.decisions?.map(\.state) == [.approved])
  }

  @Test
  func `연결이 끊겨도 앞서 받은 목록을 보여 주고, 다시 이어지면 알림을 거둬요`() async {
    let source = FakeDecisions([.fixture()])
    let queue = DecisionQueue(source: source)
    await queue.refresh()
    source.fail(with: URLError(.cannotConnectToHost))
    await queue.refresh()
    #expect(queue.decisions?.map(\.state) == [.waiting])
    #expect(queue.problem != nil)
    source.fail(with: nil)
    await queue.refresh()
    #expect(queue.problem == nil)
  }

  @Test
  func `서버가 결정을 받지 않으면 그 까닭을 그대로 보여 주고 결정은 기다리는 채로 둬요`() async {
    let source = FakeDecisions([.fixture()])
    let queue = DecisionQueue(source: source)
    await queue.refresh()
    source.fail(with: ServerRefusal(errorDescription: "이미 끝난 결정이에요."))
    await queue.send(.approve, to: "a")
    #expect(queue.refusal == .init(id: "a", reason: "이미 끝난 결정이에요."))
    #expect(queue.sending == nil)
    #expect(queue.decisions?.map(\.state) == [.waiting])
  }
}
