import Foundation
import Observation
import PDDApi
import Testing
@testable import PDD

@MainActor
@Suite(.timeLimit(.minutes(1)))
struct NotifierTests {
  private let notifier: Notifier
  private let shop: Project = .init(folder: URL(filePath: "/tmp/Shop"))
  private let other: Project = .init(folder: URL(filePath: "/tmp/Other"))

  init() throws {
    notifier = Notifier(defaults: try #require(UserDefaults(suiteName: "NotifierTests")))
  }

  /// 내가 결정할 일이 이만큼 있는 창이에요.
  private func workspace(waiting count: Int) async throws -> Workspace {
    let fake = FakeServer()
    let tasks = (0 ..< count).map { Components.Schemas.TaskDto.fixture(id: "\($0)") }
    try fake.answer("getTasks", with: tasks)
    let workspace = Workspace(server: fake.server)
    await workspace.desk.queue.refresh()
    return workspace
  }

  private func wait(untilCount count: Int) async {
    for await current in Observations({ notifier.decisionCount }) where current == count {
      break
    }
  }

  @Test
  func `알림을 누르면 그 알림이 온 프로젝트의 창에서 열고 그 창을 앞으로 가져와요`() async throws {
    let here = try await workspace(waiting: 1)
    let there = try await workspace(waiting: 1)
    var raised = [Project]()
    notifier.raise = { raised.append($0) }
    async let _: Void = notifier.follow(NoticeWatch(here), in: shop)
    async let _: Void = notifier.follow(NoticeWatch(there), in: other)
    await wait(untilCount: 2)
    notifier.open(.init(project: shop, notice: .fixture(.prdStopped, of: "request")))
    #expect(here.trail.current == Spot(page: .requests, item: "request"))
    #expect(there.trail.current == Spot(page: .decisions))
    #expect(raised == [shop])
  }

  @Test
  func `창이 없을 때 누른 알림은 그 프로젝트의 창이 뜨면 열어요`() async throws {
    let here = try await workspace(waiting: 1)
    let there = try await workspace(waiting: 1)
    var raised = [Project]()
    notifier.open(.init(project: shop, notice: .fixture(.answered, of: "request")))
    notifier.raise = { raised.append($0) }
    #expect(raised == [shop])
    async let _: Void = notifier.follow(NoticeWatch(there), in: other)
    async let _: Void = notifier.follow(NoticeWatch(here), in: shop)
    await wait(untilCount: 2)
    #expect(here.trail.current == Spot(page: .requests, item: "request"))
    #expect(here.requestDesk.panel.isShowing(.chat))
    #expect(there.trail.current == Spot(page: .decisions))
  }

  @Test
  func `결정할 일은 프로젝트마다 더하고, 같은 프로젝트를 두 창에서 열어도 한 번만 세요`() async throws {
    let first = try await workspace(waiting: 2)
    let second = try await workspace(waiting: 2)
    let third = try await workspace(waiting: 3)
    async let _: Void = notifier.follow(NoticeWatch(first), in: shop)
    async let _: Void = notifier.follow(NoticeWatch(second), in: shop)
    async let _: Void = notifier.follow(NoticeWatch(third), in: other)
    await wait(untilCount: 5)
  }

  @Test
  func `같은 프로젝트를 두 창에서 열어도 한 번만 알리고, 앞 창에서 보고 있으면 알리지 않아요`() async throws {
    let front = NoticeWatch(try await workspace(waiting: 1))
    let behind = NoticeWatch(try await workspace(waiting: 1))
    behind.workspace.go(to: .map)
    front.isFront = true
    async let _: Void = notifier.follow(front, in: shop)
    async let _: Void = notifier.follow(behind, in: shop)
    async let _: Void = notifier.follow(NoticeWatch(workspace(waiting: 1)), in: other)
    await wait(untilCount: 2)
    #expect(!notifier.isNews(.init(project: shop, notice: .fixture(id: "seen"))))
    #expect(notifier.isNews(.init(project: other, notice: .fixture(id: "seen"))))
    front.workspace.go(to: .ideas)
    #expect(notifier.isNews(.init(project: shop, notice: .fixture(id: "new"))))
    #expect(!notifier.isNews(.init(project: shop, notice: .fixture(id: "new"))))
  }
}
