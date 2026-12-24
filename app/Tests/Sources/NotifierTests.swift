import Foundation
import Observation
import PDDServerApi
import Testing
import UserNotifications
@testable import PDD

@MainActor
@Suite(.timeLimit(.minutes(1)))
struct NotifierTests {
  private let notifier: Notifier
  /// 띄운 알림의 이름표예요.
  private let posted: AsyncStream<String>
  private let fake: FakeServer = .init()
  private let session: Session
  private let raised: Raised = .init()
  private let directory: Directory = .init(workspaces: [
    .fixture(
      [.fixture(), .fixture(id: "cafe", name: "Cafe")],
      archived: [.init(name: "Old", id: "old")],
    ),
    .fixture(id: "b", [.fixture(id: "docs", name: "Docs")]),
  ])
  private let remote: ServerID
  private let cafe: WindowPlace = .init(server: .thisMac, project: "cafe")

  init() throws {
    remote = try #require(ServerID(address: "pdd.example.com"))
    let defaults = try #require(UserDefaults(suiteName: "NotifierTests"))
    defaults.set(true, forKey: "notices")
    let (posted, continuation) = AsyncStream<String>.makeStream()
    self.posted = posted
    notifier = Notifier(defaults: defaults, permission: .allowed) {
      continuation.yield($0.identifier)
    }
    session = Session(server: fake.server)
    try fake.answer("getDirectory", with: directory)
    try signIn(to: fake)
  }

  private func signIn(to fake: FakeServer) throws {
    try fake.answer("getSession", with: Session.Visit(state: .init(value1: .signedIn), server: ""))
  }

  private func wait(until isReady: @escaping @MainActor @Sendable () -> Bool) async {
    for await isReady in Observations(isReady) where isReady {
      break
    }
  }

  private func next() async -> String? {
    for await id in posted {
      return id
    }
    return nil
  }

  private func place(_ project: String) -> WindowPlace {
    WindowPlace(server: .thisMac, project: project)
  }

  private func window(on project: String) throws -> WindowDesk {
    let workspace = try #require(directory.workspace(of: project))
    return WindowDesk(fake, session: session, workspace: workspace, project: project)
  }

  /// 창이 떠 있고, 부르면 앞으로 나오는 것을 `raised`에 적어요.
  private func show(_ windows: WindowDesk...) async {
    await session.directory.refresh()
    notifier.raise = raised.raise
    for window in windows {
      notifier.take(window, on: .thisMac, isFront: false)
    }
  }

  private func click(_ notice: Notice) {
    notifier.open(.init(server: .thisMac, notice: notice))
  }

  @Test
  func `창이 없어도 이어진 뒤에 새로 생긴 일을 알리고, 끊겼다 이으면 그동안 생긴 일도 알려요`() async throws {
    try fake.answer(notices: [], at: 1, waiting: 1)
    async let _: Void = notifier.follow { [session] in [.thisMac: session] }
    await wait { notifier.decisionCount == 1 }
    try fake.answer(notices: [.fixture(id: "new")], at: 2, waiting: 2)
    fake.tell(.task)
    #expect(await next() == "new")
    #expect(notifier.decisionCount == 2)
    try fake.answer(notices: [.fixture(.answered, id: "missed", in: "cafe")], at: 3)
    fake.cutLive()
    #expect(await next() == "missed")
    #expect(fake.query(of: "getNotices") == "after=2.0")
  }

  @Test
  func `앞에 있는 창에서 보고 있는 일은 알리지 않아요`() async throws {
    try fake.answer(notices: [], at: 1, waiting: 1)
    try notifier.take(window(on: "shop"), on: .thisMac, isFront: true)
    async let _: Void = notifier.follow { [session] in [.thisMac: session] }
    await wait { notifier.decisionCount == 1 }
    try fake.answer(
      notices: [.fixture(id: "seen"), .fixture(id: "elsewhere", workspace: "b")],
      at: 2,
    )
    fake.tell(.task)
    #expect(await next() == "elsewhere")
  }

  @Test
  func `결정할 일 화면이어도 창이 뒤에 있거나 닫혔으면 보고 있는 것이 아니에요`() throws {
    let window = try window(on: "shop")
    notifier.take(window, on: .thisMac, isFront: true)
    #expect(notifier.isShown(.fixture(in: "cafe")))
    notifier.take(window, on: .thisMac, isFront: false)
    #expect(!notifier.isShown(.fixture()))
    notifier.take(window, on: .thisMac, isFront: true)
    notifier.forget(window)
    #expect(!notifier.isShown(.fixture()))
  }

  @Test
  func `그 프로젝트의 그 요청에서 대화를 펼쳐 두었을 때만 AI가 답한 것을 보고 있어요`() throws {
    let window = try window(on: "shop")
    window.openChat(of: "open")
    #expect(window.shows(.fixture(.answered, of: "open")))
    #expect(!window.shows(.fixture(.answered, of: "other")))
    #expect(!window.shows(.fixture(.answered, of: "open", in: "cafe")))
    window.project.requestDesk.panel.toggle(.chat)
    #expect(!window.shows(.fixture(.answered, of: "open")))
  }

  @Test
  func `앱 아이콘의 수는 서버마다 기다리는 것을 더한 수고, 서버를 잊으면 빠져요`() async throws {
    let other = FakeServer()
    let there = Session(server: other.server)
    try signIn(to: other)
    try fake.answer(notices: [], at: 1, waiting: 2)
    try other.answer(notices: [], at: 1, waiting: 3, in: "other")
    let known = Known([.thisMac: session, remote: there])
    async let _: Void = notifier.follow { known.sessions }
    await wait { notifier.decisionCount == 5 }
    known.sessions[remote] = nil
    await wait { notifier.decisionCount == 2 }
  }

  @Test
  func `한 서버에 두 주소로 붙어도 같은 일은 한 번만 알리고 한 번만 세요`() async throws {
    let other = FakeServer()
    let there = Session(server: other.server)
    try signIn(to: other)
    try fake.answer(notices: [], at: 1, waiting: 1)
    try other.answer(notices: [], at: 2, waiting: 2)
    async let _: Void = notifier.follow { [session, remote] in [.thisMac: session, remote: there] }
    await wait { [session] in session.notices.latest != nil && there.notices.latest != nil }
    #expect(notifier.decisionCount == 2)
    try fake.answer(notices: [.fixture(id: "new")], at: 3)
    fake.tell(.task)
    #expect(await next() == "new")
    try other.answer(notices: [.fixture(id: "new"), .fixture(id: "later")], at: 4)
    other.tell(.task)
    #expect(await next() == "later")
  }

  @Test
  func `목록에서 뺀 서버여도 창이 떠 있는 동안에는 새로 생긴 일을 받아요`() async throws {
    try fake.answer(notices: [], at: 1, waiting: 2)
    let window = try window(on: "shop")
    notifier.take(window, on: remote, isFront: true)
    async let _: Void = notifier.follow { [:] }
    await wait { notifier.decisionCount == 2 }
    notifier.forget(window)
    await wait { notifier.decisionCount == 0 }
  }

  @Test
  func `알림을 누르면 그 프로젝트를 보고 있는 창에서 열고 그 창을 앞으로 가져와요`() async throws {
    let (here, there) = try (window(on: "shop"), window(on: "cafe"))
    await show(there, here)
    click(.fixture(.prdStopped, in: "cafe"))
    #expect(there.trail.current == Spot(page: .requests, project: "cafe", item: "request"))
    #expect(here.trail.current == Spot(page: .decisions))
    #expect(raised.places == [cafe])
  }

  @Test
  func `그 프로젝트를 보는 창이 없으면 같은 워크스페이스의 창에서 옮겨 가요`() async throws {
    let (here, elsewhere) = try (window(on: "shop"), window(on: "docs"))
    await show(here, elsewhere)
    click(.fixture(id: "7", in: "cafe"))
    #expect(here.desk.selection == .init(project: "cafe", id: "7"))
    #expect(elsewhere.desk.selection == nil)
    #expect(raised.places == [place("shop")])
    click(.fixture(.answered, in: "cafe"))
    #expect(here.current == "cafe")
    #expect(here.project.requestDesk.panel.isShowing(.chat))
  }

  @Test
  func `더 볼 수 없는 프로젝트의 알림을 누르면 옮기지 않고 그 서버의 창에서 알려요`() async throws {
    let window = try window(on: "shop")
    await show(window)
    click(.fixture(.answered, in: "gone"))
    #expect(window.current == "shop")
    #expect(window.page == .decisions)
    #expect(window.toaster.toast?.title == "이 프로젝트를 볼 수 없어요")
    #expect(window.toaster.toast?.detail == "gone")
    #expect(raised.places == [place("shop")])
    click(.fixture(.answered, in: "old"))
    #expect(window.current == "shop")
    #expect(window.toaster.toast?.title == "프로젝트가 보관됐어요")
  }

  @Test
  func `맞는 창이 없으면 새로 띄우고, 뜨면 거기서 열어요`() async throws {
    let elsewhere = try window(on: "docs")
    await show(elsewhere)
    click(.fixture(.answered, in: "cafe"))
    await wait { [raised, cafe] in raised.places == [cafe] }
    notifier.take(elsewhere, on: .thisMac, isFront: true)
    #expect(elsewhere.page == .decisions)
    let opened = try window(on: "cafe")
    notifier.take(opened, on: .thisMac, isFront: true)
    #expect(opened.trail.current == Spot(page: .requests, project: "cafe", item: "request"))
    #expect(opened.project.requestDesk.panel.isShowing(.chat))
  }

  @Test
  func `앱을 켠 알림은 되살아난 창이 목록을 받을 때까지 기다렸다가, 받을 창이 없을 때만 새로 띄워요`() async throws {
    click(.fixture(.answered, in: "cafe"))
    let restored = UUID()
    notifier.places[restored] = place("shop")
    notifier.raise = raised.raise
    async let _: Void = notifier.follow { [session] in [.thisMac: session] }
    await wait { [session] in session.directory.value != nil }
    let window = try window(on: "shop")
    notifier.take(window, on: .thisMac, isFront: true)
    #expect(window.current == "cafe")
    #expect(raised.places.isEmpty)

    notifier.forget(window)
    notifier.places[restored] = place("docs")
    click(.fixture(.answered, in: "cafe"))
    await wait { [raised, cafe] in raised.places == [cafe] }
  }

  @Test
  func `그 프로젝트를 보던 창도 함께 되살아나면 먼저 뜬 창이 가로채지 않아요`() async throws {
    await session.directory.refresh()
    click(.fixture(.answered, in: "cafe"))
    for project in ["shop", "cafe"] {
      notifier.places[UUID()] = place(project)
    }
    let (first, second) = try (window(on: "shop"), window(on: "cafe"))
    notifier.take(first, on: .thisMac, isFront: true)
    #expect(first.page == .decisions)
    notifier.take(second, on: .thisMac, isFront: false)
    #expect(second.page == .requests)
  }

  @Test
  func `워크스페이스를 보고 있는 창이 있으면 그 창이 보는 자리를 알려 줘요`() async throws {
    let window = try window(on: "shop")
    await show(window)
    window.choose(project: "cafe")
    #expect(notifier.place(in: "a") == cafe)
    #expect(notifier.place(in: "b") == nil)
  }
}

/// 앱이 아는 서버예요.
@MainActor
@Observable
private final class Known {
  var sessions: [ServerID: Session]

  init(_ sessions: [ServerID: Session]) {
    self.sessions = sessions
  }
}

/// 앞으로 가져오거나 새로 띄운 창의 자리예요.
@MainActor
@Observable
private final class Raised {
  private(set) var places: [WindowPlace] = []

  func raise(_ place: WindowPlace) {
    places.append(place)
  }
}
