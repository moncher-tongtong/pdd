import PDDServerApi
import Testing
@testable import PDD

@MainActor
struct NoticeWatchTests {
  private let fake: FakeServer = .init()
  private let window: WindowDesk
  private let watch: NoticeWatch

  init() {
    window = WindowDesk(fake)
    watch = NoticeWatch(window, on: fake.server)
    window.go(to: .map)
  }

  @Test
  func `앞서 받은 뒤에 지금의 프로젝트에 생긴 일만 받아요`() async throws {
    let here = Notice.fixture(id: "here")
    try fake.answer("getNotices", with: Components.Schemas.OverviewNoticesDto(
      cursor: 7.5,
      notices: [here, .fixture(id: "there", in: "cafe")],
      waiting: 0,
      workspaces: [],
    ))
    #expect(await watch.receive() == [here])
    #expect(fake.query(of: "getNotices") == nil)
    _ = await watch.receive()
    #expect(fake.query(of: "getNotices") == "after=7.5")
  }

  @Test
  func `결정할 일 화면이어도 창이 뒤에 있으면 새 결정을 보고 있는 것이 아니에요`() {
    let task = Notice.fixture(id: "1")
    window.go(to: .decisions)
    watch.isFront = true
    #expect(watch.isShowing(task))
    watch.isFront = false
    #expect(!watch.isShowing(task))
  }

  @Test
  func `그 요청의 대화를 펼쳐 두었을 때만 AI가 답한 것을 보고 있어요`() {
    watch.isFront = true
    window.openChat(of: "open")
    let here = Notice.fixture(.answered, id: "1", of: "open")
    #expect(watch.isShowing(here))
    #expect(!watch.isShowing(.fixture(.answered, id: "2", of: "other")))
    window.project.requestDesk.panel.toggle(.chat)
    #expect(!watch.isShowing(here))
  }
}
