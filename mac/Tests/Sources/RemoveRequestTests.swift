import PDDApi
import Testing
@testable import PDD

@MainActor
struct RemoveRequestTests {
  private let fake: FakeServer = .init()
  private let errand: Errand<RequestAction> = .init()
  private let workspace: Workspace

  init() throws {
    try fake.answer("getStatuses", with: [Request]())
    try fake.answer("deleteRequest", status: 204, with: "")
    workspace = Workspace(server: fake.server)
    workspace.open("a", on: .requests)
  }

  private func request(direct: Bool) -> Request {
    .init(
      id: "a",
      label: "인사말 바꾸기",
      idea: "늘 같은 말이에요.",
      direct: direct,
      author: "폴",
      participants: ["폴"],
      deployNow: false,
      createdAt: 0,
      mine: true,
      joined: true,
      phase: .init(value1: .drafting),
      group: .init(value1: .drafting),
      actions: [],
    )
  }

  @Test
  func `지우면 목록으로 돌아가고 남은 아이디어로 가는 길을 알려요`() async {
    await errand.remove(request(direct: false), from: workspace)
    #expect(workspace.trail.current == Spot(page: .requests))
    #expect(workspace.toaster.toast?.spot == Spot(page: .ideas, item: "a"))
  }

  @Test
  func `아이디어 없이 시작한 것을 지우면 없는 아이디어로 보내지 않아요`() async {
    await errand.remove(request(direct: true), from: workspace)
    #expect(workspace.toaster.toast != nil)
    #expect(workspace.toaster.toast?.spot == nil)
  }

  @Test
  func `지운 PRD를 고치던 것은 버려서 아이디어를 다시 컨펌해도 나오지 않아요`() async {
    let blank = Prd(
      screens: [],
      excluded: [],
      events: [],
      decided: [],
      open: [],
      rules: [],
      asks: [],
    )
    let prd = RequestPrd(
      state: .init(value1: .open),
      prd: .init(value1: blank),
      version: 1,
      left: [],
    )
    workspace.requestDesk.edits["a"] = PrdEditing(prd)
    #expect(workspace.requestDesk.isEditing("a"))
    await errand.remove(request(direct: false), from: workspace)
    #expect(workspace.requestDesk.edits.isEmpty)
  }

  @Test
  func `지우는 동안 다른 곳으로 갔으면 그 자리에 둬요`() async {
    let workspace = workspace
    fake.whileAnswering("deleteRequest") {
      await workspace.open("b", on: .requests)
    }
    await errand.remove(request(direct: true), from: workspace)
    #expect(workspace.trail.current == Spot(page: .requests, item: "b"))
  }

  @Test
  func `지우지 못하면 보던 것을 그대로 두고 까닭을 보여 줘요`() async throws {
    try fake.refuse("deleteRequest", status: 409, because: "만드는 동안에는 지울 수 없어요.")
    await errand.remove(request(direct: true), from: workspace)
    #expect(workspace.trail.current == Spot(page: .requests, item: "a"))
    #expect(errand.refusal == "만드는 동안에는 지울 수 없어요.")
    #expect(workspace.toaster.toast == nil)
  }
}
