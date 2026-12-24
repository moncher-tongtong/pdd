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
  private let notifier: Notifier
  private let opened: Opened = .init()
  private let fake: FakeServer = .init()

  init() throws {
    defaults = try #require(UserDefaults(suiteName: name))
    // 테스트를 돌릴 때 주는 실행 인자가 여기에 남긴 서버까지 가려서 비워요.
    defaults.setVolatileDomain([:], forName: UserDefaults.argumentDomain)
    notifier = Notifier(defaults: defaults)
    try fake.answer("getSession", with: Session.Visit(state: .init(value1: .signedIn), server: ""))
    try fake.answer("getDirectory", with: Directory.fixture([.fixture()]))
  }

  isolated deinit {
    defaults.removePersistentDomain(forName: name)
  }

  @Test
  func `창이 보는 자리는 뜰 때도, 다른 서버로 갈 때도 알리고 닫으면 거둬요`() async throws {
    let last = try WindowPlace(
      server: #require(ServerID(address: "a.example.com")),
      project: "shop",
    )
    let next = try WindowPlace(
      server: #require(ServerID(address: "b.example.com")),
      project: "shop",
    )
    PDD.Servers(defaults: defaults).remember(last)
    let window = try await ViewWindow(
      OpenedWindow(opened: opened).appEnvironment(
        defaults,
        notifier: notifier,
        servers: PDD.Servers(defaults: defaults, transport: fake),
      )
    )
    #expect(Array(notifier.places.values) == [last])
    opened.place = next
    try await window.settle()
    #expect(Array(notifier.places.values) == [next])
    opened.isShown = false
    try await window.settle()
    #expect(notifier.places.isEmpty)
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
