import PDDApi
import Testing
@testable import PDD

@MainActor
struct WindowDeskTabsTests {
  private typealias Task = Components.Schemas.TaskDto

  private let fake: FakeServer = .init()

  private func window(_ tasks: [Task] = []) async throws -> WindowDesk {
    try fake.answer(tasks: tasks)
    let window = WindowDesk(fake)
    await window.desk.queue.list.refresh()
    window.desk.settle()
    return window
  }

  /// 화면은 고른 결정을 하나 따로 받고, 받을 때마다 맞춰요.
  private func receive(_ window: WindowDesk) async throws {
    await window.desk.queue.list.refresh()
    try await window.desk.queue.feed(of: #require(window.desk.selection)).refresh()
    window.desk.settle()
    window.followSelection()
  }

  @Test
  func `탭을 옮겨 다녀도 탭마다 보던 자리가 남아요`() async throws {
    let window = try await window()
    window.arrange(.tabs)
    window.open("a", on: .ideas)
    window.tab = .page(.features)
    window.go(to: .map)
    window.tab = .page(.requests)
    #expect(window.trail.current == Spot(page: .requests))
    #expect(window.path(in: .ideas) == [Spot(page: .ideas, item: "a")])
    #expect(window.root(of: .features) == Spot(page: .map))
    window.tab = .page(.ideas)
    #expect(window.trail.current == Spot(page: .ideas, item: "a"))
    window.tab = .page(.features)
    #expect(window.page == .map)
  }

  @Test
  func `배포는 PRD 탭에서 바꿔 보고, 연 PRD에서 뒤로 가면 목록이 보여요`() async throws {
    let window = try await window()
    window.arrange(.tabs)
    window.go(to: .release)
    #expect(window.tab == .page(.requests))
    #expect(window.root(of: .requests) == Spot(page: .release))
    window.open("r", on: .requests)
    #expect(window.path(in: .requests) == [Spot(page: .requests, item: "r")])
    window.pop(to: [], in: .requests)
    #expect(window.trail.current == Spot(page: .requests))
  }

  @Test
  func `다른 자리로 보내면 탭과 화면이 함께 옮겨 가요`() async throws {
    let window = try await window([.fixture(id: "a"), .fixture(id: "b")])
    window.arrange(.tabs)
    window.openChat(of: "r")
    #expect(window.tab == .page(.requests))
    #expect(window.path(in: .requests) == [Spot(page: .requests, item: "r")])
    window.open("feature", on: .map)
    #expect(window.tab == .page(.features))
    window.open("b", on: .decisions)
    #expect(window.tab == .page(.decisions))
    #expect(window.path(in: .decisions) == [Spot(page: .decisions, item: "b")])
    #expect(window.desk.current?.id == .init("b"))
  }

  @Test
  func `탭 배치에서 다른 자리로 가거나 찾기를 열면 본문을 덮던 시트를 거둬요`() async throws {
    let window = try await window([.fixture(id: "a")])
    window.arrange(.tabs)
    window.desk.panel.toggle(.properties)
    window.openChat(of: "r")
    #expect(!window.desk.panel.isOpen)
    #expect(window.project.requestDesk.panel.isShowing(.chat))
    window.tab = .search
    #expect(!window.project.requestDesk.panel.isOpen)
    window.placeSheet = .places
    window.openChat(of: "r")
    #expect(window.placeSheet == nil)
  }

  @Test
  func `뒤로 밀어 나오면 다른 탭에 다녀와도 목록이 보여요`() async throws {
    let window = try await window()
    window.arrange(.tabs)
    window.open("a", on: .ideas)
    window.pop(to: [], in: .ideas)
    #expect(window.trail.current == Spot(page: .ideas))
    window.tab = .page(.requests)
    window.tab = .page(.ideas)
    #expect(window.path(in: .ideas).isEmpty)
  }

  @Test
  func `보이지 않는 탭의 화면이 걷혀도 보던 자리는 그대로예요`() async throws {
    let window = try await window()
    window.arrange(.tabs)
    window.open("a", on: .ideas)
    window.open("r", on: .requests)
    window.pop(to: [], in: .ideas)
    #expect(window.trail.current == Spot(page: .requests, item: "r"))
  }

  @Test
  func `찾은 것이 보던 자리여도 찾기에서 그 자리로 돌아가요`() async throws {
    let window = try await window()
    window.arrange(.tabs)
    window.open("a", on: .ideas)
    window.tab = .search
    #expect(window.tab == .search)
    window.open("a", on: .ideas)
    #expect(window.tab == .page(.ideas))
  }

  @Test
  func `설정을 닫으면 열기 전에 보던 자리로 돌아가요`() async throws {
    let window = try await window()
    window.arrange(.tabs)
    window.open("a", on: .ideas)
    window.go(to: .settings)
    #expect(window.showsSettingsSheet)
    #expect(window.tab == .page(.ideas))
    window.showsSettingsSheet = false
    #expect(window.trail.current == Spot(page: .ideas, item: "a"))
  }

  @Test
  func `탭 배치에서 결정을 끝내면 다음 결정이 이어 나오고, 다 끝내면 목록이 나와요`() async throws {
    let window = try await window([.fixture(id: "a"), .fixture(id: "b")])
    window.arrange(.tabs)
    for (id, next) in [("a", "b"), ("b", nil)] {
      try await receive(window)
      try fake.answer("postVote", status: 201, with: Task.fixture(id: id, state: .approved))
      try fake.answer(tasks: next.map { [.fixture(id: $0)] } ?? [])
      await window.desk.approve()
      window.followSelection()
      #expect(window.trail.current == Spot(page: .decisions, item: next))
    }
  }

  @Test
  func `탭 배치에서 읽던 결정을 서버가 거두어도 남아 있고, 다시 올라오면 그것으로 이어 봐요`() async throws {
    let other = Task.fixture(id: "a", requestId: "other")
    let window = try await window([other, .fixture(id: "b")])
    window.arrange(.tabs)
    window.open("b", on: .decisions)
    let renewed = Task.fixture(id: "c")
    for (tasks, opened) in [
      ([other], Task.fixture(id: "b", state: .withdrawn)),
      ([other, renewed], renewed),
    ] {
      try fake.answer(tasks: tasks)
      try fake.answer("getTask", in: FakeServer.project, of: "b", with: opened)
      try await receive(window)
      #expect(window.trail.current == Spot(page: .decisions, item: opened.id))
      #expect(window.desk.current?.requestId == "request")
    }
    window.open("b", on: .decisions)
    #expect(window.trail.current == Spot(page: .decisions, item: "c"))
  }

  @Test
  func `탭 배치에서 목록만 보일 때는 고른 결정을 확정할 수 없어요`() async throws {
    let window = try await window([.fixture(id: "a")])
    window.arrange(.tabs)
    #expect(window.visibleDesk != nil)
    window.pop(to: [], in: .decisions)
    #expect(window.visibleDesk == nil)
  }

  @Test
  func `창의 크기가 바뀌어도 보던 결정이 그대로이고, 좁으면 옆 패널을 접어 둬요`() async throws {
    let window = try await window([.fixture(id: "a"), .fixture(id: "b")])
    window.open("b", on: .decisions)
    window.arrange(.tabs)
    #expect(window.trail.current == Spot(page: .decisions, item: "b"))
    #expect(!window.desk.panel.isOpen)
    window.arrange(.sidebar)
    #expect(window.trail.current == Spot(page: .decisions))
    #expect(window.desk.current?.id == .init("b"))
    #expect(window.desk.panel.isOpen)
  }
}
