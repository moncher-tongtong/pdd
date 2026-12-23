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
  func `결정할 일을 보고 있으면 새 결정을 알리지 않지만, 창이 뒤에 있으면 알려요`() {
    let first = Notice.fixture(id: "1")
    let second = Notice.fixture(id: "2")
    _ = watch.pick(from: [])
    workspace.go(to: .decisions)
    watch.isFront = true
    #expect(watch.pick(from: [first]).isEmpty)
    watch.isFront = false
    #expect(watch.pick(from: [first, second]) == [second])
  }

  @Test
  func `그 요청의 대화를 펼쳐 두었을 때만 AI가 답한 것을 알리지 않아요`() {
    _ = watch.pick(from: [])
    watch.isFront = true
    workspace.openChat(of: "open")
    let here = Notice.fixture(.answered, id: "1", of: "open")
    let elsewhere = Notice.fixture(.answered, id: "2", of: "other")
    #expect(watch.pick(from: [here, elsewhere]) == [elsewhere])
    workspace.requestDesk.panel.toggle(.chat)
    let folded = Notice.fixture(.answered, id: "3", of: "open")
    #expect(watch.pick(from: [folded]) == [folded])
  }
}
