import PDDApi
import Testing
@testable import PDD

@MainActor
struct WorkspaceTests {
  private func workspace(_ tasks: [Components.Schemas.TaskDto]) async throws -> Workspace {
    let fake = FakeServer()
    try fake.answer("getTasks", with: tasks)
    let workspace = Workspace(server: fake.server)
    await workspace.desk.queue.refresh()
    workspace.desk.selectFirstIfNeeded()
    return workspace
  }

  private func ids(_ workspace: Workspace, matching text: String) -> [String] {
    workspace.commands(matching: text).flatMap(\.items).map(\.id)
  }

  @Test
  func `맵을 보는 동안에는 보이지 않는 결정을 확정하거나 돌려보낼 수 없어요`() async throws {
    let workspace = try await workspace([.fixture()])
    #expect(ids(workspace, matching: "").contains("approve"))
    workspace.go(to: .map)
    #expect(workspace.visibleDesk == nil)
    #expect(!ids(workspace, matching: "").contains("approve"))
    #expect(!ids(workspace, matching: "").contains("giveBack"))
  }

  @Test
  func `물음의 말로 결정을 찾아요`() async throws {
    let ask = Decision.Ask(id: "ask", question: "몇 번부터 바꿀까요?", why: "", suggestion: "5번")
    let workspace = try await workspace([.fixture(id: "a"), .fixture(id: "b", ask: ask)])
    #expect(ids(workspace, matching: "몇 번부터") == ["decision b"])
    #expect(!ids(workspace, matching: "").contains("decision b"))
  }

  @Test
  func `목록에서 연 것을 차례로 넘겨 봐도 뒤로 가면 목록이 나와요`() async throws {
    let workspace = try await workspace([])
    workspace.go(to: .ideas)
    workspace.open("a", on: .ideas)
    workspace.step(by: 1, in: ["a", "b", "c"])
    workspace.step(by: 1, in: ["a", "b", "c"])
    workspace.step(by: 1, in: ["a", "b", "c"])
    #expect(workspace.trail.current == Spot(page: .ideas, item: "c"))
    #expect(workspace.lastOpened[.ideas] == "c")
    workspace.goBack()
    #expect(workspace.trail.current == Spot(page: .ideas))
    workspace.goForward()
    #expect(workspace.trail.current == Spot(page: .ideas, item: "c"))
  }

  @Test
  func `뒤로 갔다가 다른 곳으로 가면 앞으로 갈 곳이 없어요`() async throws {
    let workspace = try await workspace([])
    workspace.go(to: .ideas)
    workspace.goBack()
    workspace.go(to: .map)
    #expect(!workspace.trail.canGoForward)
    workspace.goBack()
    #expect(workspace.page == .decisions)
  }
}
