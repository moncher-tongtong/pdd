import PDDServerApi
import SwiftUI
import Testing
@testable import PDD

/// 앱을 켠 알림을 누른 뒤에 iPhone의 배치로 창이 떠요.
@MainActor
struct CompactWindowTests {
  private let fake: FakeServer = .init()
  private let session: Session
  private let windowDesk: WindowDesk

  init() async throws {
    session = Session(server: fake.server)
    windowDesk = WindowDesk(fake, session: session)
    try fake.answer("getDirectory", with: Directory.fixture([.fixture()]))
    try fake.answer(tasks: [.fixture()])
    await session.directory.refresh()
  }

  private func open(clicking notice: Notice) async throws {
    let defaults = try #require(UserDefaults(suiteName: "CompactWindowTests"))
    let notifier = Notifier(defaults: defaults)
    notifier.open(.init(server: .thisMac, notice: notice))
    let place = WindowPlace(server: .thisMac, project: FakeServer.project)
    let window = try await ViewWindow(
      MainWindow(session: session, window: windowDesk)
        .task { await session.follow() }
        .appEnvironment(defaults, notifier: notifier)
        .environment(\.openedPlace, .constant(place))
        .environment(\.horizontalSizeClass, .compact)
    )
    try await window.settle()
  }

  @Test
  func `결정할 일의 알림으로 켜면 결정이 열려 있어요`() async throws {
    try await open(clicking: .fixture(id: "a"))
    #expect(windowDesk.arrangement == .tabs)
    #expect(windowDesk.trail.current == Spot(page: .decisions, item: "a"))
  }

  @Test
  func `답의 알림으로 켜면 요청의 대화가 열려 있어요`() async throws {
    try await open(clicking: .fixture(.answered))
    #expect(windowDesk.trail.current == Spot(page: .requests, item: "request"))
    #expect(windowDesk.project.requestDesk.panel.isShowing(.chat))
  }
}
