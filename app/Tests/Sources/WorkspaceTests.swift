import PDDApi
import Testing
@testable import PDD

@MainActor
struct WorkspaceTests {
  private func workspace(
    _ tasks: [Components.Schemas.TaskDto],
    ideas: [Idea] = [],
    requests: [Request] = [],
  ) async throws -> Workspace {
    let fake = FakeServer()
    try fake.answer("getTasks", with: tasks)
    try fake.answer("getIdeas", with: ideas)
    try fake.answer("getStatuses", with: requests)
    let workspace = Workspace(server: fake.server)
    await workspace.desk.queue.refresh()
    await workspace.ideas.refresh()
    await workspace.requests.refresh()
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
  func `결정할 일을 다시 고르면 끝난 결정을 떠나 내 차례의 맨 위를 봐요`() async throws {
    let workspace = try await workspace([
      .fixture(id: "closed", state: .approved),
      .fixture(id: "a"),
    ])
    workspace.open("closed", on: .decisions)
    workspace.choose(.decisions)
    #expect(workspace.desk.tab == .mine)
    #expect(workspace.desk.selection == "a")
  }

  @Test
  func `물음의 말로 결정을 찾아요`() async throws {
    let ask = Decision.Ask(id: "ask", question: "몇 번부터 바꿀까요?", why: "", suggestion: "5번")
    let workspace = try await workspace([.fixture(id: "a"), .fixture(id: "b", ask: ask)])
    #expect(ids(workspace, matching: "몇 번부터") == ["decision b"])
    #expect(!ids(workspace, matching: "").contains("decision b"))
  }

  @Test
  func `끝난 것은 이름이 더 맞아도 찾은 것의 맨 뒤에 나와요`() async throws {
    let workspace = try await workspace(
      [.fixture(id: "closed", state: .approved), .fixture(id: "open")],
      ideas: [.fixture(id: "closed", label: "인사", stage: .settled), .fixture(id: "open")],
      requests: [.fixture(id: "closed", phase: .merged), .fixture(id: "open")],
    )
    workspace.go(to: .map)
    #expect(ids(workspace, matching: "인사") == [
      "decision open",
      "idea open",
      "request open",
      "idea closed",
      "decision closed",
      "request closed",
    ])
  }

  @Test
  func `지금 할 수 있는 일 다음에는 이름이 찾는 말과 잘 맞는 것부터 나와요`() async throws {
    let workspace = try await workspace([.fixture()], ideas: [
      .fixture(id: "loose", label: "인사말을 쉽게 바꾸기"),
      .fixture(id: "leading", label: "바꾸기 쉬운 인사말"),
      .fixture(id: "same", label: "바꾸기"),
    ])
    #expect(ids(workspace, matching: "바꾸기") == [
      "open request",
      "idea same",
      "idea leading",
      "idea loose",
      "decision a",
    ])
  }

  @Test
  func `속성을 여닫으면 지금 읽는 것의 속성만 여닫아요`() async throws {
    let workspace = try await workspace([.fixture()])
    #expect(workspace.sidePanel === workspace.desk.panel)
    workspace.open("a", on: .ideas)
    #expect(workspace.sidePanel === workspace.ideaDesk.panel)
    workspace.open("a", on: .requests)
    #expect(workspace.sidePanel === workspace.requestDesk.panel)
    workspace.go(to: .requests)
    #expect(workspace.sidePanel == nil)
  }

  @Test
  func `아이디어를 읽는 동안에는 AI와의 대화를 펼치지 않아요`() async throws {
    let workspace = try await workspace([.fixture()])
    workspace.open("a", on: .ideas)
    workspace.toggleChat()
    #expect(workspace.ideaDesk.panel.isShowing(.properties))
    workspace.go(to: .decisions)
    workspace.toggleChat()
    #expect(workspace.desk.panel.isShowing(.chat))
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
