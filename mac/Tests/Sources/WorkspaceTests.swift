import PDDApi
import Testing
@testable import PDD

@MainActor
struct WorkspaceTests {
  private func workspace(_ decisions: [Decision]) async -> Workspace {
    let desk = DecisionDesk(queue: DecisionQueue(source: FakeDecisions(decisions)))
    await desk.queue.refresh()
    desk.selectFirstIfNeeded()
    let feed = MapFeed(source: FakeMap(.fixture(features: ["a"])))
    return Workspace(desk: desk, map: MapDesk(feed: feed))
  }

  @Test
  func `맵을 보는 동안에는 보이지 않는 결정을 확정하거나 돌려보낼 수 없어요`() async {
    let workspace = await workspace([.fixture()])
    #expect(workspace.commands(matching: "").contains(.approve))
    workspace.page = .map
    #expect(workspace.visibleDesk == nil)
    #expect(!workspace.commands(matching: "").contains(.approve))
    #expect(!workspace.commands(matching: "").contains(.giveBack))
  }

  @Test
  func `물음의 말로 결정을 찾아요`() async {
    let ask = Decision.Ask(id: "ask", question: "몇 번부터 바꿀까요?", why: "", suggestion: "5번")
    let decision = Decision.fixture(ask: ask)
    let workspace = await workspace([decision])
    #expect(workspace.commands(matching: "몇 번부터") == [.open(decision)])
  }
}
