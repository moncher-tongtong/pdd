import PDDApi
import Testing
@testable import PDD

@MainActor
struct RequestCommandsTests {
  private let fake: FakeServer = .init()
  private let workspace: Workspace

  init() {
    workspace = Workspace(server: fake.server)
  }

  /// 이런 일을 할 수 있는 요청을 열어요.
  private func open(
    _ phase: Components.Schemas.RequestPhase,
    _ actions: [RequestAction],
    blocked: [RequestAction] = [],
  ) async throws {
    try fake.answer("getStatuses", with: [
      Request.fixture(phase: phase, actions: actions, blocked: blocked)
    ])
    await workspace.requests.refresh()
    workspace.open("a", on: .requests)
  }

  private var titles: [String] {
    workspace.requestCommands.filter { $0.section == .now }.map(\.title)
  }

  private func run(_ title: String) throws {
    try #require(workspace.requestCommands.first { $0.title == title }).run()
  }

  @Test
  func `명령 메뉴에는 연 요청에 지금 할 수 있는 일과 볼 것만 있어요`() async throws {
    try await open(.stopped, [.build, .edit, .deploy], blocked: [.remove])
    #expect(titles == ["이어서 만들기", "PRD 수정하기", "구현 과정 보기", "변경 보기", "AI와 이야기하기"])
    try await open(.merging, [.cancel])
    try run("변경 보기")
    #expect(titles == ["합치기 취소", "PRD 보기", "구현 과정 보기", "AI와 이야기하기"])
    try run("AI와 이야기하기")
    #expect(titles == ["합치기 취소", "PRD 보기", "구현 과정 보기"])
    workspace.go(to: .requests)
    #expect(titles.isEmpty)
  }

  @Test
  func `되돌릴 수 없는 일은 명령 메뉴에서 골라도 먼저 물어요`() async throws {
    try await open(.built, [.merge, .remove])
    try run("main에 합치기")
    #expect(workspace.requestDesk.build(of: "a").isConfirming)
    try run("PRD 지우기")
    #expect(workspace.requestDesk.removing == "a")
    #expect(fake.receivedCount(of: "postBuildMerge") == 0)
    #expect(fake.receivedCount(of: "deleteRequest") == 0)
  }

  @Test
  func `다른 것을 보다가 고치기를 골라도 적던 것을 이어서 고쳐요`() async throws {
    try await open(.drafting, [.edit])
    let blank = Prd(
      screens: [],
      excluded: [],
      events: [],
      decided: [],
      open: [],
      rules: [],
      asks: [],
    )
    try fake.answer("getPrd", with: RequestPrd(
      state: .init(value1: .open),
      prd: .init(value1: blank),
      version: 1,
      left: [],
      waiting: [],
    ))
    let desk = workspace.requestDesk.prd(of: "a")
    await desk.feed.refresh()
    workspace.requestDesk.section = .steps
    try run("PRD 수정하기")
    #expect(workspace.requestDesk.isEditing("a"))
    #expect(!titles.contains("PRD 수정하기"))
    desk.editing?.draft.can = "인사말을 골라요."
    workspace.requestDesk.section = .steps
    try run("PRD 수정하기")
    #expect(workspace.requestDesk.isEditing("a"))
    #expect(desk.editing?.draft.can == "인사말을 골라요.")
  }

  @Test
  func `속성을 접어 뒀어도 서버가 받지 않은 까닭이 보이게 펼쳐요`() async throws {
    try await open(.drafting, [.join])
    let desk = workspace.requestDesk
    let request = try #require(workspace.request("a"))
    desk.panel.toggle(.properties)
    let work = Components.Schemas.DirectWorkDto(
      id: "a",
      label: "인사말 바꾸기",
      stage: .init(value1: .drafting),
      mine: true,
      joined: true,
      participants: ["민지"],
    )
    try fake.answer("putWorkParticipant", with: work)
    await desk.errand(on: "a").join(request, in: workspace)
    #expect(!desk.panel.isOpen)
    try fake.refuse("putWorkParticipant", status: 409, because: "이미 확정했어요.")
    await desk.errand(on: "a").join(request, in: workspace)
    #expect(desk.panel.isShowing(.properties))
    #expect(desk.errand(on: "a").refusal(of: .join) == "이미 확정했어요.")
    #expect(desk.errand(on: "a").refusal(of: .remove) == nil)
  }

  @Test
  func `답을 기다리는 동안 다른 요청으로 갔으면 거기 펼친 대화를 바꾸지 않아요`() async throws {
    try await open(.drafting, [.join])
    let workspace = workspace
    let request = try #require(workspace.request("a"))
    try fake.refuse("putWorkParticipant", status: 409, because: "이미 확정했어요.")
    fake.whileAnswering("putWorkParticipant") { await workspace.openChat(of: "b") }
    await workspace.requestDesk.errand(on: "a").join(request, in: workspace)
    #expect(workspace.requestDesk.panel.isShowing(.chat))
  }
}
