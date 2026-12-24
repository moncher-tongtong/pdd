import PDDServerApi
import SwiftUI
import Testing
@testable import PDD

/// 서버에 붙은 창이 로그인과 프로젝트의 목록에 따라 무엇을 여는지 봐요.
@MainActor
@Suite(.timeLimit(.minutes(1)))
struct ServerWindowTests {
  @Observable
  @MainActor
  final class Opened {
    var project: String?
  }

  private let fake: FakeServer = .init()
  private let session: Session
  private let reach: WindowReach = .init()
  private let opened: Opened = .init()

  init() throws {
    session = Session(server: fake.server)
    try fake.answer("deleteSession", status: 204, with: "")
    try fake.answer("getSession", with: visit(of: "minji"))
  }

  private func visit(of member: String?) -> Session.Visit {
    .init(
      state: .init(value1: member == nil ? .signedOut : .signedIn),
      server: "민지의 Mac",
      member: member,
      name: member,
    )
  }

  private func open(_ project: String?) async throws -> ViewWindow {
    opened.project = project
    let defaults = try #require(UserDefaults(suiteName: "ServerWindowTests"))
    let window = try await ViewWindow(
      ZStack {
        ServerWindow(
          session: session,
          project: Binding { opened.project } set: { opened.project = $0 },
        )
        WindowReach.Menu(reach: reach)
      }
      .environment(Notifier(defaults: defaults))
    )
    try await window.settle()
    return window
  }

  @Test
  func `들어간 프로젝트가 하나뿐이면 고르게 하지 않고 바로 열어요`() async throws {
    let shop = Directory.fixture([.init(id: "shop", name: "Shop")], only: "shop")
    try fake.answer("getDirectory", with: shop)
    let window = try await open(nil)
    #expect(opened.project == "shop")
    #expect(reach.window != nil)
    #expect(fake.address(of: "getMap")?.lastPathComponent == "shop")
    #expect(fake.receivedCount(of: "getLive") == 1)
    window.window.close()
  }

  @Test
  func `들어간 프로젝트가 여럿이면 고를 때까지 기다려요`() async throws {
    let both = ["shop", "other"].map { Components.Schemas.ProjectDto(id: $0, name: $0) }
    try fake.answer("getDirectory", with: Directory.fixture(both))
    let window = try await open(nil)
    #expect(session.directory.value != nil)
    #expect(opened.project == nil)
    window.window.close()
  }

  @Test
  func `로그인이 풀렸다가 같은 사람이 돌아오면 적던 것부터 이어 쓰고, 다른 사람이면 새로 시작해요`() async throws {
    try fake.answer("getDirectory", with: Directory.fixture([.init(id: "shop", name: "Shop")]))
    let window = try await open("shop")
    let first = try #require(reach.window)
    first.project.composer.draft.body = "적던 것"

    try fake.answer("getSession", with: visit(of: nil))
    await session.signOut()
    try await window.settle()
    #expect(reach.window == nil)
    try fake.answer("postSession", status: 201, with: visit(of: "minji"))
    await session.signIn(email: "", password: "")
    try await window.settle()
    #expect(reach.window === first)

    try fake.answer("getSession", with: visit(of: nil))
    await session.signOut()
    try await window.settle()
    try fake.answer("postSession", status: 201, with: visit(of: "harin"))
    await session.signIn(email: "", password: "")
    try await window.settle()
    try await window.settle()
    #expect(reach.window != nil)
    #expect(reach.window?.project.composer.draft == Draft())
    window.window.close()
  }

  @Test
  func `보던 프로젝트에서 빠지거나 폴더가 없어지면 닫고, 돌아오면 이어서 봐요`() async throws {
    let shop = Directory.fixture([.init(id: "shop", name: "Shop")])
    try fake.answer("getDirectory", with: shop)
    let window = try await open("shop")
    let first = try #require(reach.window)
    let moved = Components.Schemas.ProjectDto(id: "shop", name: "Shop", problem: "폴더가 없어졌어요.")
    for directory in [Directory.fixture([]), .fixture([moved])] {
      try fake.answer("getDirectory", with: directory)
      fake.tellDirectory()
      try await window.settle()
      #expect(session.directory.value == directory)
      #expect(reach.window == nil)
      try fake.answer("getDirectory", with: shop)
      fake.tellDirectory()
      try await window.settle()
      #expect(reach.window === first)
    }
    window.window.close()
  }
}
