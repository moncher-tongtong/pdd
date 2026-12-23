import PDDApi
import Testing
@testable import PDD

@MainActor
struct BuildDeskTests {
  private let fake: FakeServer = .init()

  private func request(
    _ phase: Components.Schemas.RequestPhase,
    _ actions: [BuildDesk.Action],
  ) -> Request {
    Request(
      id: "a",
      label: "인사말 바꾸기",
      idea: "",
      direct: true,
      author: "폴",
      participants: ["폴"],
      deployNow: false,
      createdAt: 0,
      mine: true,
      joined: true,
      phase: .init(value1: phase),
      group: .init(value1: .making),
      actions: actions.map { .init(kind: .init(value1: $0)) },
    )
  }

  private func building(cancelable: Bool = true) -> RequestBuild {
    RequestBuild(
      state: .init(value1: .building),
      doing: .init(value1: .init(kind: .init(value1: .stage), text: "PRD를 보고 만들게 해요.")),
      cancelable: cancelable,
    )
  }

  @Test
  func `만들기를 시키면 요청의 목록을 다시 받을 때까지 버튼을 누를 수 없어요`() async throws {
    let workspace = Workspace(server: fake.server)
    let desk = BuildDesk(id: "a", workspace: workspace)
    try fake.answer("postBuild", status: 201, with: building())
    try fake.answer("getStatuses", with: [request(.building, [.cancel])])
    fake.whileAnswering("getStatuses") {
      #expect(await desk.errand.running == .build)
    }
    await desk.start()
    #expect(desk.errand.running == nil)
    #expect(desk.build.value == building())
    let updated = try #require(workspace.requests.value?.first)
    #expect(desk.action(on: updated)?.kind.value1 == .cancel)
  }

  @Test
  func `서버가 합치기를 받지 않으면 묻던 창에 까닭을 남기고, 받으면 닫아요`() async throws {
    let desk = BuildDesk(id: "a", workspace: Workspace(server: fake.server))
    try fake.answer("getStatuses", with: [Request]())
    try fake.refuse("postBuildMerge", status: 409, because: "만든 것만 합칠 수 있어요.")
    desk.isConfirming = true
    await desk.merge()
    #expect(desk.isConfirming)
    #expect(desk.errand.refusal == "만든 것만 합칠 수 있어요.")

    try fake.answer("postBuildMerge", status: 201, with: building())
    await desk.merge()
    #expect(!desk.isConfirming)
    #expect(desk.errand.refusal == nil)
  }

  @Test
  func `취소를 시켜도 하던 일이 꺼질 때까지는 취소하는 중이에요`() async throws {
    let desk = BuildDesk(id: "a", workspace: Workspace(server: fake.server))
    try fake.answer("getStatuses", with: [Request]())
    try fake.answer("getBuild", with: building())
    await desk.build.refresh()
    #expect(desk.build.value?.isCanceling == false)

    try fake.answer("deleteBuild", with: building(cancelable: false))
    await desk.cancel()
    #expect(desk.build.value?.isCanceling == true)

    try fake.answer(
      "getBuild",
      with: RequestBuild(state: .init(value1: .stopped), cancelable: false),
    )
    await desk.build.refresh()
    #expect(desk.build.value?.isCanceling == false)
  }

  @Test
  func `만들고 합치는 것과 상관없는 일은 버튼으로 내놓지 않아요`() {
    let desk = BuildDesk(id: "a", workspace: Workspace(server: fake.server))
    #expect(desk.action(on: request(.built, [.merge, .edit, .deploy]))?.kind.value1 == .merge)
    #expect(desk.action(on: request(.merged, [.edit, .deploy, .remove])) == nil)
  }
}
