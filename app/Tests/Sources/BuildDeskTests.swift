import CoreGraphics
import Foundation
import PDDApi
import Testing
@testable import PDD

@MainActor
struct BuildDeskTests {
  private let fake: FakeServer = .init()

  private func building() -> RequestBuild {
    RequestBuild(
      state: .init(value1: .building),
      doing: .init(value1: .init(kind: .init(value1: .stage), text: "AI가 PRD를 보고 구현하고 있어요.")),
      cancelable: true,
    )
  }

  @Test
  func `만들기를 시키면 요청의 목록을 다시 받을 때까지 버튼을 누를 수 없어요`() async throws {
    let project = ProjectDesk(fake)
    let desk = project.requestDesk.build(of: "a")
    try fake.answer("postBuild", status: 201, with: building())
    try fake.answer("getStatuses", with: [
      RequestGroup.fixture([.fixture(phase: .building, actions: [.cancel])])
    ])
    fake.whileAnswering("getStatuses") {
      #expect(await desk.errand.running == .build)
    }
    await desk.start()
    #expect(desk.errand.running == nil)
    #expect(desk.build.value == building())
    let updated = try #require(project.request("a"))
    #expect(desk.action(on: updated)?.kind.value1 == .cancel)
  }

  @Test
  func `서버가 합치기를 받지 않으면 묻던 창에 까닭을 남기고, 본 것을 받으면 닫아요`() async throws {
    let desk = ProjectDesk(fake).requestDesk.build(of: "a")
    try fake.answer("getStatuses", with: [RequestGroup]())
    try fake.answer("getBuild", with: RequestBuild(
      state: .init(value1: .built),
      cancelable: false,
      head: "seen",
    ))
    await desk.build.refresh()
    try fake.refuse("postBuildMerge", status: 409, because: "구현이 끝난 것만 합칠 수 있어요.")
    desk.isConfirming = true
    await desk.merge()
    #expect(desk.isConfirming)
    #expect(desk.errand.refusal == "구현이 끝난 것만 합칠 수 있어요.")

    try fake.answer("postBuildMerge", status: 201, with: building())
    await desk.merge()
    #expect(!desk.isConfirming)
    #expect(desk.errand.refusal == nil)
    let sent = try fake.received("postBuildMerge", as: Components.Schemas.MergeFormDto.self)
    #expect(sent.map(\.head) == ["seen", "seen"])
  }

  @Test
  func `화면으로 확인할 규칙마다 찍은 화면을 받고, 받지 못하면 까닭을 남겨요`() async throws {
    let desk = ProjectDesk(fake).requestDesk.build(of: "a")
    let rules = [Components.Schemas.ScreenRuleDto(id: "near-photo", text: "사진이 날짜 가까이에 보여요.")]
    try fake.refuse("getBuildShot", status: 404, because: "이 규칙이 보이는 스크린샷이 없어요.")
    await desk.loadShots(of: rules)
    guard case .missing("이 규칙이 보이는 스크린샷이 없어요.") = desk.shots["near-photo"] else {
      Issue.record("까닭이 남지 않았어요.")
      return
    }
    let png = """
      iVBORw0KGgoAAAANSUhEUgAAAAMAAAACCAIAAAASFvFNAAAAEE\
      lEQVR42mMw7vgPQQxwFgBi5Apd4m+UtQAAAABJRU5ErkJggg==
      """
    try fake.answer("getBuildShot", of: "near-photo", withPNG: #require(Data(base64Encoded: png)))
    await desk.loadShots(of: rules)
    guard case .taken(let image) = desk.shots["near-photo"] else {
      Issue.record("찍은 화면을 받지 못했어요.")
      return
    }
    #expect(image.width == 3)
    #expect(image.height == 2)
  }

  @Test
  func `배포를 누르거나 빼면 배포 화면에도 바로 보이고, 받지 않으면 까닭을 남겨요`() async throws {
    let project = ProjectDesk(fake)
    let desk = project.requestDesk.build(of: "a")
    let waiting = Release(
      queue: [.init(requestId: "a", label: "인사말 바꾸기", at: 0)],
      past: [],
    )
    try fake.answer("postRelease", of: "a", status: 201, with: waiting)
    try fake.answer("getStatuses", with: [
      RequestGroup.fixture([.fixture(phase: .merged, actions: [.withdraw, .deploy])])
    ])
    await desk.press()
    #expect(project.release.value == waiting)
    #expect(try desk.action(on: #require(project.request("a")))?.kind.value1 == .withdraw)

    try fake.refuse("deleteRelease", status: 404, because: "배포를 기다리는 기능이 아니에요.")
    await desk.withdraw()
    #expect(desk.errand.refusal(of: .withdraw) == "배포를 기다리는 기능이 아니에요.")
  }

  @Test
  func `만들고 합쳐서 배포하는 것과 상관없는 일은 버튼으로 내놓지 않아요`() {
    let desk = ProjectDesk(fake).requestDesk.build(of: "a")
    #expect(desk.action(on: .fixture(phase: .built, actions: [.merge, .edit, .deploy]))?.kind
      .value1 == .merge)
    #expect(desk.action(on: .fixture(phase: .merged, actions: [.edit, .deploy, .remove])) == nil)
  }
}
