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

  @Test
  func `맵을 보는 동안에는 보이지 않는 결정을 확정하거나 돌려보낼 수 없어요`() async throws {
    let workspace = try await workspace([.fixture()])
    #expect(workspace.commands(matching: "").contains(.approve))
    workspace.page = .map
    #expect(workspace.visibleDesk == nil)
    #expect(!workspace.commands(matching: "").contains(.approve))
    #expect(!workspace.commands(matching: "").contains(.giveBack))
  }

  @Test
  func `물음의 말로 결정을 찾아요`() async throws {
    let ask = Decision.Ask(id: "ask", question: "몇 번부터 바꿀까요?", why: "", suggestion: "5번")
    let workspace = try await workspace([.fixture(id: "a"), .fixture(id: "b", ask: ask)])
    #expect(workspace.commands(matching: "몇 번부터").map(\.id) == ["b"])
  }
}
