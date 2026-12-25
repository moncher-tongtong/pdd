import Observation
import PDDApi
import Testing
@testable import PDD

@MainActor
struct PrdDeskTests {
  private let fake: FakeServer = .init()
  private let project: ProjectDesk

  init() {
    project = ProjectDesk(fake)
  }

  private func written(
    version: Double,
    hypothesis: String = "자주 볼 거예요.",
    left: [String] = [],
  ) -> RequestPrd {
    .init(
      state: .init(value1: .open),
      prd: .init(value1: .init(
        can: "인사말을 바꿔요.",
        hypothesis: hypothesis,
        screens: [],
        excluded: ["글꼴 바꾸기"],
        events: [],
        decided: [],
        open: [],
        rules: [.init(id: "kept", text: "다시 켜도 그대로예요.", check: .init(value1: .test))],
        answered: [],
      )),
      version: version,
      left: left,
      waiting: [],
    )
  }

  private func editing(_ prd: RequestPrd) async throws -> PrdDesk {
    try fake.answer("getPrd", with: prd)
    let desk = project.requestDesk.prd(of: "a")
    await desk.feed.refresh()
    desk.edit()
    return desk
  }

  @Test
  func `저장하면 양식을 닫고 서버가 돌려준 PRD를 보여 줘요`() async throws {
    let desk = try await editing(written(version: 1))
    desk.editing?.draft.can = "인사말을 골라요."
    let saved = written(version: 2, left: ["측정할 행동"])
    try fake.answer("putPrd", with: saved)
    await desk.save()
    #expect(desk.editing == nil)
    #expect(desk.feed.value == saved)
  }

  @Test
  func `서버가 받지 않으면 까닭을 보여 주고 적던 것은 남겨요`() async throws {
    let desk = try await editing(written(version: 1))
    desk.editing?.draft.can = "인사말을 골라요."
    try fake.refuse("putPrd", status: 409, because: "수정하는 사이에 PRD가 바뀌었어요.")
    await desk.save()
    #expect(desk.errand.refusal == "수정하는 사이에 PRD가 바뀌었어요.")
    #expect(desk.editing?.draft.can == "인사말을 골라요.")
  }

  @Test
  func `바뀐 PRD를 이어서 고치면 내가 고친 칸만 적던 대로 두고 새 PRD를 고쳐요`() async throws {
    let desk = try await editing(written(version: 1))
    desk.editing?.draft.can = "인사말을 골라요."
    desk.editing?.draft.excluded.removeAll()
    let latest = written(version: 2, hypothesis: "더 오래 볼 거예요.")
    try fake.answer("getPrd", with: latest)
    await desk.feed.refresh()
    #expect(desk.newer == latest.prd?.value1)
    desk.catchUp()
    #expect(desk.newer == nil)
    try fake.answer("putPrd", with: latest)
    await desk.save()
    let form = try #require(try fake.received(
      "putPrd",
      as: Components.Schemas.PrdEditDto.self,
    ).last)
    #expect(form.version == 2)
    #expect(form.can == "인사말을 골라요.")
    #expect(form.hypothesis == "더 오래 볼 거예요.")
    #expect(form.excluded.isEmpty)
  }

  @Test
  func `PRD는 그대로이고 더 정할 것만 바뀌면 PRD가 바뀌었다고 하지 않아요`() async throws {
    let desk = try await editing(written(version: 1))
    try fake.answer("getPrd", with: written(version: 1, left: ["측정할 행동"]))
    await desk.feed.refresh()
    #expect(desk.newer == nil)
  }

  @Test
  func `다른 곳에 다녀와도 적던 것이 남아 있어요`() async throws {
    let desk = try await editing(written(version: 1))
    desk.editing?.draft.can = "인사말을 골라요."
    #expect(project.requestDesk.prd(of: "b").editing == nil)
    #expect(project.requestDesk.prd(of: "a").editing == desk.editing)
  }

  @Test
  func `더한 줄의 꼭 적어야 하는 칸이 비어 있으면 저장할 수 없어요`() async throws {
    let desk = try await editing(written(version: 1))
    #expect(desk.isFilled)
    desk.editing?.draft.screens.append(.init(value: .init(label: "글자 크기 고르기", place: " ")))
    #expect(!desk.isFilled)
    desk.editing?.draft.screens.removeAll()
    #expect(desk.isFilled)
  }

  @Test
  func `고친 규칙은 앞의 id를 지키고 더한 규칙은 id 없이 보내요`() async throws {
    let desk = try await editing(written(version: 1))
    desk.editing?.draft.rules[0].value.text = "껐다 켜도 그대로예요."
    desk.editing?.draft.rules.append(.init(
      value: .init(text: "두 줄까지 보여요.", check: .init(value1: .screen))
    ))
    try fake.answer("putPrd", with: written(version: 2))
    await desk.save()
    let form = try #require(try fake.received(
      "putPrd",
      as: Components.Schemas.PrdEditDto.self,
    ).last)
    #expect(form.rules.map(\.id) == ["kept", nil])
    #expect(form.rules.map(\.text) == ["껐다 켜도 그대로예요.", "두 줄까지 보여요."])
  }

  @Test
  func `구현 과정으로 넘어가면 고치던 PRD가 있어도 목록의 단축키를 막지 않아요`() async throws {
    _ = try await editing(written(version: 1))
    #expect(project.requestDesk.isEditing("a"))
    project.requestDesk.section = .steps
    #expect(!project.requestDesk.isEditing("a"))
  }

  @Test
  func `저장하는 동안 이어 적은 글은 남아서 저장한 PRD 위에 이어 고쳐요`() async throws {
    let desk = try await editing(written(version: 1))
    desk.editing?.draft.can = "인사말을"
    try fake.answer("putPrd", with: written(version: 2, hypothesis: "서버가 다듬었어요."))
    fake.whileAnswering("putPrd") {
      await MainActor.run { desk.editing?.draft.can = "인사말을 골라요." }
    }
    await desk.save()
    let editing = try #require(desk.editing)
    #expect(editing.draft.can == "인사말을 골라요.")
    #expect(editing.draft.hypothesis == "서버가 다듬었어요.")
    #expect(editing.version == 2)
    #expect(editing.isChanged)
  }

  @Test(.timeLimit(.minutes(1)), arguments: [Topic.idea, .task, .release])
  func `누가 결정하면 연 요청의 결정 기록을 다시 받아요`(topic: Topic) async throws {
    let live = Live(server: fake.server)
    let desk = project.requestDesk.prd(of: "a")
    try fake.answer("getRecords", with: [RequestRecord]())
    async let _: Void = live.run()
    async let _: Void = project.requestDesk.follow(
      "a",
      on: ProjectLive(live: live, project: FakeServer.project),
    )
    for await records in Observations({ desk.records.value }) where records != nil {
      break
    }
    let made = RequestRecord(name: "민지", roles: ["CEO"], deed: "PRD를 확정했어요", createdAt: 1)
    try fake.answer("getRecords", with: [made])
    fake.tell(topic)
    for await records in Observations({ desk.records.value }) where records == [made] {
      break
    }
  }
}
