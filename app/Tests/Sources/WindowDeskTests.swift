import PDDApi
import Testing
@testable import PDD

@MainActor
struct WindowDeskTests {
  private func window(
    _ tasks: [Components.Schemas.TaskDto],
    ideas: [Idea] = [],
    requests: [Request] = [],
  ) async throws -> WindowDesk {
    let fake = FakeServer()
    try fake.answer(tasks: tasks)
    try fake.answer("getIdeas", with: [IdeaGroup.fixture(ideas)])
    try fake.answer("getStatuses", with: [RequestGroup.fixture(requests)])
    let window = WindowDesk(fake)
    await window.desk.queue.list.refresh()
    await window.project.ideas.refresh()
    await window.project.requests.refresh()
    window.desk.settle()
    if let selection = window.desk.selection {
      await window.desk.queue.feed(of: selection).refresh()
    }
    return window
  }

  private func ids(_ window: WindowDesk, matching text: String) -> [String] {
    window.commands(matching: text, workspaces: []).flatMap(\.items).map(\.id)
  }

  @Test
  func `맵을 보는 동안에는 보이지 않는 결정을 확정하거나 돌려보낼 수 없어요`() async throws {
    let window = try await window([.fixture()])
    #expect(ids(window, matching: "").contains("approve"))
    window.go(to: .map)
    #expect(window.visibleDesk == nil)
    #expect(!ids(window, matching: "").contains("approve"))
    #expect(!ids(window, matching: "").contains("giveBack"))
  }

  @Test
  func `결정할 일을 다시 고르면 끝난 결정을 떠나 내 차례의 맨 위를 봐요`() async throws {
    let window = try await window([
      .fixture(id: "closed", state: .approved),
      .fixture(id: "a"),
    ])
    window.open("closed", on: .decisions)
    window.choose(.decisions)
    #expect(window.desk.tab == .mine)
    #expect(window.desk.selection == .init("a"))
  }

  @Test
  func `물음의 말로 결정을 찾아요`() async throws {
    let ask = Components.Schemas.PrdAskDto(
      id: "ask",
      question: "몇 번부터 바꿀까요?",
      why: "",
      suggestion: "5번",
    )
    let window = try await window([.fixture(id: "a"), .fixture(id: "b", ask: ask)])
    #expect(ids(window, matching: "몇 번부터") == ["decision shop b"])
    #expect(!ids(window, matching: "").contains("decision shop b"))
  }

  @Test
  func `끝난 것은 이름이 더 맞아도 찾은 것의 맨 뒤에 나와요`() async throws {
    let window = try await window(
      [.fixture(id: "closed", state: .approved), .fixture(id: "open")],
      ideas: [.fixture(id: "closed", label: "인사", stage: .settled), .fixture(id: "open")],
      requests: [.fixture(id: "closed", phase: .merged), .fixture(id: "open")],
    )
    window.go(to: .map)
    #expect(ids(window, matching: "인사") == [
      "decision shop open",
      "idea open",
      "request open",
      "idea closed",
      "decision shop closed",
      "request closed",
    ])
  }

  @Test
  func `지금 할 수 있는 일 다음에는 이름이 찾는 말과 잘 맞는 것부터 나와요`() async throws {
    let window = try await window([.fixture()], ideas: [
      .fixture(id: "loose", label: "인사말을 쉽게 바꾸기"),
      .fixture(id: "leading", label: "바꾸기 쉬운 인사말"),
      .fixture(id: "same", label: "바꾸기"),
    ])
    #expect(ids(window, matching: "바꾸기") == [
      "open request",
      "idea same",
      "idea leading",
      "idea loose",
      "decision shop a",
    ])
  }

  @Test
  func `속성을 여닫으면 지금 읽는 것의 속성만 여닫아요`() async throws {
    let window = try await window([.fixture()])
    #expect(window.sidePanel === window.desk.panel)
    window.open("a", on: .ideas)
    #expect(window.sidePanel === window.project.ideaDesk.panel)
    window.open("a", on: .requests)
    #expect(window.sidePanel === window.project.requestDesk.panel)
    window.go(to: .requests)
    #expect(window.sidePanel == nil)
  }

  @Test
  func `아이디어를 읽는 동안에는 AI와의 대화를 펼치지 않아요`() async throws {
    let window = try await window([.fixture()])
    window.open("a", on: .ideas)
    window.toggleChat()
    #expect(window.project.ideaDesk.panel.isShowing(.properties))
    window.go(to: .decisions)
    window.toggleChat()
    #expect(window.desk.panel.isShowing(.chat))
  }

  @Test
  func `목록에서 연 것을 차례로 넘겨 봐도 뒤로 가면 목록이 나와요`() async throws {
    let window = try await window([])
    window.go(to: .ideas)
    window.open("a", on: .ideas)
    window.step(by: 1, in: ["a", "b", "c"])
    window.step(by: 1, in: ["a", "b", "c"])
    window.step(by: 1, in: ["a", "b", "c"])
    #expect(window.trail.current == Spot(page: .ideas, item: "c"))
    #expect(window.project.lastOpened[.ideas] == "c")
    window.goBack()
    #expect(window.trail.current == Spot(page: .ideas))
    window.goForward()
    #expect(window.trail.current == Spot(page: .ideas, item: "c"))
  }

  @Test
  func `뒤로 갔다가 다른 곳으로 가면 앞으로 갈 곳이 없어요`() async throws {
    let window = try await window([])
    window.go(to: .ideas)
    window.goBack()
    window.go(to: .map)
    #expect(!window.trail.canGoForward)
    window.goBack()
    #expect(window.page == .decisions)
  }
}
