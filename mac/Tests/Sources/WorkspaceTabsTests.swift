import PDDApi
import Testing
@testable import PDD

@MainActor
struct WorkspaceTabsTests {
  private typealias Task = Components.Schemas.TaskDto

  private let fake: FakeServer = .init()

  private func workspace(_ tasks: [Task] = []) async throws -> Workspace {
    try fake.answer("getTasks", with: tasks)
    let workspace = Workspace(server: fake.server)
    await workspace.desk.queue.refresh()
    workspace.desk.selectFirstIfNeeded()
    return workspace
  }

  @Test
  func `탭을 옮겨 다녀도 탭마다 보던 자리가 남아요`() async throws {
    let workspace = try await workspace()
    workspace.arrange(.tabs)
    workspace.open("a", on: .ideas)
    workspace.tab = .page(.features)
    workspace.go(to: .map)
    workspace.tab = .page(.requests)
    #expect(workspace.trail.current == Spot(page: .requests))
    #expect(workspace.path(in: .ideas) == [Spot(page: .ideas, item: "a")])
    #expect(workspace.root(of: .features) == Spot(page: .map))
    workspace.tab = .page(.ideas)
    #expect(workspace.trail.current == Spot(page: .ideas, item: "a"))
    workspace.tab = .page(.features)
    #expect(workspace.page == .map)
  }

  @Test
  func `다른 자리로 보내면 탭과 화면이 함께 옮겨 가요`() async throws {
    let workspace = try await workspace([.fixture(id: "a"), .fixture(id: "b")])
    workspace.arrange(.tabs)
    workspace.openChat(of: "r")
    #expect(workspace.tab == .page(.requests))
    #expect(workspace.path(in: .requests) == [Spot(page: .requests, item: "r")])
    workspace.open("feature", on: .map)
    #expect(workspace.tab == .page(.features))
    workspace.open("b", on: .decisions)
    #expect(workspace.tab == .page(.decisions))
    #expect(workspace.path(in: .decisions) == [Spot(page: .decisions, item: "b")])
    #expect(workspace.desk.current?.id == "b")
  }

  @Test
  func `탭 배치에서 다른 자리로 가거나 찾기를 열면 본문을 덮던 시트를 거둬요`() async throws {
    let workspace = try await workspace([.fixture(id: "a")])
    workspace.arrange(.tabs)
    workspace.desk.panel.toggle(.properties)
    workspace.openChat(of: "r")
    #expect(!workspace.desk.panel.isOpen)
    #expect(workspace.requestDesk.panel.isShowing(.chat))
    workspace.tab = .search
    #expect(!workspace.requestDesk.panel.isOpen)
  }

  @Test
  func `뒤로 밀어 나오면 다른 탭에 다녀와도 목록이 보여요`() async throws {
    let workspace = try await workspace()
    workspace.arrange(.tabs)
    workspace.open("a", on: .ideas)
    workspace.pop(to: [], in: .ideas)
    #expect(workspace.trail.current == Spot(page: .ideas))
    workspace.tab = .page(.requests)
    workspace.tab = .page(.ideas)
    #expect(workspace.path(in: .ideas).isEmpty)
  }

  @Test
  func `보이지 않는 탭의 화면이 걷혀도 보던 자리는 그대로예요`() async throws {
    let workspace = try await workspace()
    workspace.arrange(.tabs)
    workspace.open("a", on: .ideas)
    workspace.open("r", on: .requests)
    workspace.pop(to: [], in: .ideas)
    #expect(workspace.trail.current == Spot(page: .requests, item: "r"))
  }

  @Test
  func `찾은 것이 보던 자리여도 찾기에서 그 자리로 돌아가요`() async throws {
    let workspace = try await workspace()
    workspace.arrange(.tabs)
    workspace.open("a", on: .ideas)
    workspace.tab = .search
    #expect(workspace.tab == .search)
    workspace.open("a", on: .ideas)
    #expect(workspace.tab == .page(.ideas))
  }

  @Test
  func `설정을 닫으면 열기 전에 보던 자리로 돌아가요`() async throws {
    let workspace = try await workspace()
    workspace.arrange(.tabs)
    workspace.open("a", on: .ideas)
    workspace.go(to: .settings)
    #expect(workspace.showsSettingsSheet)
    #expect(workspace.tab == .page(.ideas))
    workspace.showsSettingsSheet = false
    #expect(workspace.trail.current == Spot(page: .ideas, item: "a"))
  }

  @Test
  func `탭 배치에서 결정을 끝내면 다음 결정이 이어 나오고, 다 끝내면 목록이 나와요`() async throws {
    let workspace = try await workspace([.fixture(id: "a"), .fixture(id: "b")])
    workspace.arrange(.tabs)
    for (id, next) in [("a", "b"), ("b", nil)] {
      try fake.answer("postVote", status: 201, with: Task.fixture(id: id, state: .approved))
      await workspace.desk.approve()
      workspace.followSelection()
      #expect(workspace.trail.current == Spot(page: .decisions, item: next))
    }
  }

  @Test
  func `탭 배치에서 읽던 결정을 서버가 거두어도 남아 있고, 다시 올라오면 그것으로 이어 봐요`() async throws {
    let other = Task.fixture(id: "a", requestId: "other")
    let workspace = try await workspace([other, .fixture(id: "b")])
    workspace.arrange(.tabs)
    workspace.open("b", on: .decisions)
    for tasks in [[other], [other, Task.fixture(id: "c")]] {
      try fake.answer("getTasks", with: tasks)
      await workspace.desk.queue.refresh()
      workspace.selectFirstDecision()
      workspace.followOpenDecision()
      #expect(workspace.openedRequestId == "request")
    }
    #expect(workspace.desk.current?.id == "c")
  }

  @Test
  func `탭 배치에서 목록만 보일 때는 고른 결정을 확정할 수 없어요`() async throws {
    let workspace = try await workspace([.fixture(id: "a")])
    workspace.arrange(.tabs)
    #expect(workspace.visibleDesk != nil)
    workspace.pop(to: [], in: .decisions)
    #expect(workspace.visibleDesk == nil)
  }

  @Test
  func `창의 크기가 바뀌어도 보던 결정이 그대로이고, 좁으면 옆 패널을 접어 둬요`() async throws {
    let workspace = try await workspace([.fixture(id: "a"), .fixture(id: "b")])
    workspace.open("b", on: .decisions)
    workspace.arrange(.tabs)
    #expect(workspace.trail.current == Spot(page: .decisions, item: "b"))
    #expect(!workspace.desk.panel.isOpen)
    workspace.arrange(.sidebar)
    #expect(workspace.trail.current == Spot(page: .decisions))
    #expect(workspace.desk.current?.id == "b")
    #expect(workspace.desk.panel.isOpen)
  }
}
