import PDDApi
import Testing
@testable import PDD

@MainActor
struct IdeaDeskTests {
  private let fake: FakeServer = .init()

  private func window(_ ideas: [Idea]) async throws -> WindowDesk {
    try fake.answer("getIdeas", with: [IdeaGroup.fixture(ideas)])
    let window = WindowDesk(fake)
    await window.project.ideas.refresh()
    return window
  }

  private func opinion(_ id: Int, dropped: Bool) -> IdeaDesk.Opinion {
    .init(text: "달력처럼 보이면 좋겠어요.", id: id, author: "하린", createdAt: 0, dropped: dropped)
  }

  @Test
  func `더한 의견은 바로 보이고, 받지 않은 의견은 적던 칸에 남아요`() async throws {
    let window = try await window([.fixture(id: "a"), .fixture(id: "b")])
    let desk = window.project.ideaDesk
    desk.write("달력처럼 보이면 좋겠어요.", on: "a")
    try fake.refuse("postOpinion", status: 409, because: "이미 컨펌했어요.")
    #expect(await !desk.opine(on: "a"))
    #expect(desk.opinion(on: "a") == "달력처럼 보이면 좋겠어요.")
    let opined = Idea.fixture(id: "a", opinions: [opinion(1, dropped: false)])
    try fake.answer("postOpinion", status: 201, with: opined)
    try fake.answer("getIdeas", with: [IdeaGroup.fixture([opined, .fixture(id: "b")])])
    #expect(await desk.opine(on: "a"))
    #expect(desk.opinion(on: "a").isEmpty)
    #expect(window.project.ideas.value?.first?.ideas.map(\.opinions.count) == [1, 0])
  }

  @Test
  func `받지 않은 까닭은 시킨 아이디어의 그 일 옆에만 보여요`() async throws {
    let desk = try await window([.fixture(id: "a"), .fixture(id: "b")]).project.ideaDesk
    try fake.refuse("putParticipant", status: 409, because: "이미 컨펌했어요.")
    await desk.join("a")
    #expect(desk.refusal(of: .join, on: "a") == "이미 컨펌했어요.")
    #expect(desk.refusal(of: .join, on: "b") == nil)
    #expect(desk.refusal(of: .confirm, on: "a") == nil)
  }

  @Test
  func `넣은 의견은 빼고 뺀 의견은 다시 넣어요`() async throws {
    let desk = try await window([.fixture()]).project.ideaDesk
    try fake.answer("deleteOpinion", with: Idea.fixture())
    try fake.answer("putOpinion", with: Idea.fixture())
    await desk.toggle(opinion(1, dropped: false), on: "a")
    #expect(fake.receivedCount(of: "deleteOpinion") == 1)
    #expect(fake.receivedCount(of: "putOpinion") == 0)
    await desk.toggle(opinion(1, dropped: true), on: "a")
    #expect(fake.receivedCount(of: "putOpinion") == 1)
  }

  @Test
  func `컨펌하면 같은 id의 요청으로 가는 길을 알려요`() async throws {
    let window = try await window([.fixture()])
    try fake.answer("postConfirmation", status: 201, with: Idea.fixture())
    await window.project.ideaDesk.confirm(.fixture())
    #expect(window.toaster.toast?.spot == Spot(page: .requests, item: "a"))
  }

  @Test
  func `명령 메뉴에는 연 아이디어에 지금 할 수 있는 일만 있어요`() async throws {
    let idea = Idea.fixture(actions: [
      .init(kind: .init(value1: .confirm), blocked: "참여자가 1명 더 있어야 컨펌할 수 있어요."),
      .init(kind: .init(value1: .join)),
    ])
    let window = try await window([idea])
    window.go(to: .ideas)
    #expect(window.ideaCommands.map(\.id) == ["idea a"])
    window.open("a", on: .ideas)
    #expect(window.ideaCommands.map(\.id) == ["join", "idea a"])
  }

  @Test
  func `명령 메뉴의 아이디어는 단계와 상관없이 나중에 올린 것부터예요`() async throws {
    try fake.answer("getIdeas", with: [
      IdeaGroup.fixture([.fixture(id: "old", createdAt: 1)]),
      IdeaGroup.fixture([.fixture(id: "new", stage: .drafting, createdAt: 2)]),
    ])
    let window = WindowDesk(fake)
    await window.project.ideas.refresh()
    #expect(window.ideaCommands.map(\.id) == ["idea new", "idea old"])
  }

  @Test
  func `고치던 글은 아이디어마다 남고, 저장해야 사라져요`() async throws {
    let window = try await window([.fixture(id: "a"), .fixture(id: "b")])
    let desk = window.project.ideaDesk
    let draft = Draft(label: "기록", body: "달력으로 보고 싶어요.")
    desk.edits["a"] = draft
    window.open("b", on: .ideas)
    try fake.refuse("putIdea", status: 409, because: "이미 컨펌했어요.")
    await desk.saveEdit(of: "a")
    #expect(desk.edits == ["a": draft])
    #expect(desk.refusal(of: .edit, on: "a") == "이미 컨펌했어요.")
    try fake.answer("putIdea", with: Idea.fixture(id: "a"))
    await desk.saveEdit(of: "a")
    #expect(desk.edits.isEmpty)
  }

  @Test
  func `지우면 목록으로 돌아가지만, 지우는 동안 다른 곳으로 갔으면 그 자리에 둬요`() async throws {
    let window = try await window([.fixture(id: "a"), .fixture(id: "b")])
    try fake.answer("deleteIdea", status: 204, with: "")
    try fake.answer("getIdeas", with: [IdeaGroup]())
    window.open("a", on: .ideas)
    await window.project.ideaDesk.remove(.fixture(id: "a"), from: window)
    #expect(window.trail.current == Spot(page: .ideas))
    window.open("b", on: .ideas)
    fake.whileAnswering("deleteIdea") { await window.go(to: .map) }
    await window.project.ideaDesk.remove(.fixture(id: "b"), from: window)
    #expect(window.trail.current == Spot(page: .map))
    #expect(window.project.ideas.value?.isEmpty == true)
  }

  @Test
  func `지운 것이 보이지 않게 목록을 다시 받은 뒤에 돌아가요`() async throws {
    let window = try await window([.fixture(id: "a")])
    try fake.answer("deleteIdea", status: 204, with: "")
    window.open("a", on: .ideas)
    fake.whileAnswering("getIdeas") {
      #expect(await window.trail.current == Spot(page: .ideas, item: "a"))
    }
    await window.project.ideaDesk.remove(.fixture(id: "a"), from: window)
    #expect(window.trail.current == Spot(page: .ideas))
  }
}
