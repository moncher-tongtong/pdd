import PDDApi
import Testing
@testable import PDD

@MainActor
struct NoticeWatchTests {
  private let workspace: Workspace
  private let watch: NoticeWatch

  init() {
    workspace = Workspace(server: FakeServer().server)
    watch = NoticeWatch(workspace)
    workspace.go(to: .map)
  }

  @Test
  func `창을 열 때 이미 있던 일은 알리지 않고, 그 뒤에 생긴 일은 한 번만 알려요`() {
    let old = Notice.fixture(id: "old")
    let new = Notice.fixture(id: "new")
    #expect(watch.pick(from: [old]).isEmpty)
    #expect(watch.pick(from: [old, new]) == [new])
    #expect(watch.pick(from: [old, new]).isEmpty)
    #expect(watch.pick(from: []).isEmpty)
    #expect(watch.pick(from: [old, new]).isEmpty)
  }

  @Test
  func `결정할 일 화면이어도 창이 뒤에 있으면 새 결정을 보고 있는 것이 아니에요`() {
    let task = Notice.fixture(id: "1")
    workspace.go(to: .decisions)
    watch.isFront = true
    #expect(watch.isShowing(task))
    watch.isFront = false
    #expect(!watch.isShowing(task))
  }

  @Test
  func `그 요청의 대화를 펼쳐 두었을 때만 AI가 답한 것을 보고 있어요`() {
    watch.isFront = true
    workspace.openChat(of: "open")
    let here = Notice.fixture(.answered, id: "1", of: "open")
    #expect(watch.isShowing(here))
    #expect(!watch.isShowing(.fixture(.answered, id: "2", of: "other")))
    workspace.requestDesk.panel.toggle(.chat)
    #expect(!watch.isShowing(here))
  }
}
