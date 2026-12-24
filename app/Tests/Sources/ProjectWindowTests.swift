import Foundation
import PDDServerApi
import SwiftUI
import Testing
@testable import PDD

@MainActor
@Suite(.timeLimit(.minutes(1)))
final class ProjectWindowTests {
  private let name = "ProjectWindowTests-\(UUID())"
  private let defaults: UserDefaults
  private let fake: FakeServer = .init()
  private let session: Session
  private let notifier: Notifier
  private let opened: Opened = .init()

  init() throws {
    defaults = try #require(UserDefaults(suiteName: name))
    session = Session(server: fake.server)
    notifier = Notifier(session: session, defaults: defaults)
    try fake.answer("getSession", with: Session.Visit.fixture("minji"))
    try fake.answer("getDirectory", with: Directory.fixture([
      .fixture(),
      .fixture(id: "cafe", name: "Cafe"),
    ]))
  }

  isolated deinit {
    defaults.removePersistentDomain(forName: name)
  }

  @Test
  func `창은 마지막에 보던 자리에서 뜨고, 보는 자리를 뜰 때도 옮길 때도 알리고 닫으면 거둬요`() async throws {
    let last = WindowPlace(project: "shop")
    let next = WindowPlace(project: "cafe")
    LastPlace(defaults: defaults).remember(last)
    let window = try await ViewWindow(
      OpenedWindow(opened: opened).appEnvironment(defaults, session: session, notifier: notifier)
    )
    #expect(Array(notifier.places.values) == [last])
    opened.place = next
    try await window.settle()
    #expect(Array(notifier.places.values) == [next])
    #expect(LastPlace(defaults: defaults).resumed() == next)
    opened.isShown = false
    try await window.settle()
    #expect(notifier.places.isEmpty)
  }

  @Test
  func `프로젝트 목록으로 나왔으면 앱을 다시 켜도 나온 프로젝트로 돌아가지 않아요`() async throws {
    LastPlace(defaults: defaults).remember(WindowPlace(project: "gone"))
    let window = try await ViewWindow(
      OpenedWindow(opened: opened).appEnvironment(defaults, session: session, notifier: notifier)
    )
    #expect(opened.place == WindowPlace(project: "gone"))
    opened.place = nil
    try await window.settle()
    #expect(LastPlace(defaults: defaults).resumed() == nil)
    window.window.close()
  }

  @Test
  func `다른 사람이 들어오면 앞사람이 보던 프로젝트가 아니라 목록에서 시작해요`() async throws {
    LastPlace(defaults: defaults).remember(WindowPlace(project: "shop"))
    let window = try await ViewWindow(
      OpenedWindow(opened: opened).appEnvironment(defaults, session: session, notifier: notifier)
    )
    try fake.answer("postSession", status: 201, with: Session.Visit.fixture("minji"))
    await session.signIn()
    try await window.settle()
    #expect(opened.place == WindowPlace(project: "shop"))
    try fake.answer("postSession", status: 201, with: Session.Visit.fixture("harin"))
    await session.signIn()
    try await window.settle()
    #expect(opened.place == nil)
    window.window.close()
  }
}

/// 맥이 창마다 맡아 두는 자리예요.
@MainActor
@Observable
private final class Opened {
  var place: WindowPlace?
  var isShown = true
}

private struct OpenedWindow: View {
  @Bindable var opened: Opened

  var body: some View {
    if opened.isShown {
      ProjectWindow(place: $opened.place)
    }
  }
}
