import AppKit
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
    var isBrowsing = true
    var staysWhileJoining = false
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
    let shop = Directory.fixture([.fixture()], only: "shop")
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
    let both = ["shop", "other"].map { Components.Schemas.ProjectDto.fixture(id: $0, name: $0) }
    try fake.answer("getDirectory", with: Directory.fixture(both))
    let window = try await open(nil)
    #expect(session.directory.value != nil)
    #expect(opened.project == nil)
    window.window.close()
  }

  @Test
  func `로그인이 풀렸다가 같은 사람이 돌아오면 적던 것부터 이어 쓰고, 다른 사람이면 새로 시작해요`() async throws {
    try fake.answer("getDirectory", with: Directory.fixture([.fixture()]))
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
    let shop = Directory.fixture([.fixture()])
    try fake.answer("getDirectory", with: shop)
    let window = try await open("shop")
    let first = try #require(reach.window)
    let moved = Components.Schemas.ProjectDto.fixture(problem: "폴더가 없어졌어요.")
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

  @Test
  func `초대 코드를 넣으면 들어간 프로젝트를 바로 열고, 워크스페이스에만 들어갔으면 목록에 머물러요`() async throws {
    try fake.answer("getDirectory", with: Directory.fixture([]))
    for project in ["shop", nil] {
      opened.project = nil
      try fake.answer("postAcceptance", with: Session.Acceptance(project: project))
      let window = try await ViewWindow(
        InviteCodeForm(session: session) { [opened] in opened.project = $0 }
      )
      try await window.settle()
      let field = try #require(window.window.firstResponder as? NSTextView)
      field.insertText("code", replacementRange: NSRange(location: NSNotFound, length: 0))
      try await window.settle()
      field.insertNewline(nil)
      try await window.settle()
      #expect(opened.project == project)
      window.window.close()
    }
    let codes = try fake.received("postAcceptance", as: Components.Schemas.CodeFormDto.self)
    #expect(codes.map(\.code) == ["code", "code"])
  }

  @Test
  func `둘러보다 들어가면 그 프로젝트가 바로 열리고, 들어가는 동안에는 닫지 못해요`() async throws {
    let shop = WorkspaceProject(
      id: "shop",
      name: "Shop",
      _private: false,
      managers: [],
      people: 1,
      enters: .init(value1: .member),
    )
    try fake.answer("getWorkspace", with: Workspace.fixture(projects: [shop]))
    try fake.answer("getDirectory", with: Directory.fixture([]))
    let window = try await ViewWindow(
      Color.clear
        .sheet(isPresented: Binding { opened.isBrowsing } set: { opened.isBrowsing = $0 }) {
          ProjectBrowser(workspace: .fixture(open: 1), session: session) { [opened] in
            opened.project = $0
          }
        }
        .task { await session.follow() }
    )
    while fake.receivedCount(of: "getWorkspace") == 0 {
      try await window.settle()
    }
    let joined = Directory.fixture([.fixture()])
    fake.whileAnswering("postJoin") { [fake, opened] in
      try? fake.answer("getDirectory", with: joined)
      try? await window.settle()
      try? await window.press("\u{1b}")
      await MainActor.run { opened.staysWhileJoining = opened.isBrowsing }
    }
    try fake.answer("postJoin", status: 201, with: Components.Schemas.ProjectDto.fixture())
    // 버튼은 오른쪽 끝에 있어서, 거기를 위에서부터 눌러 내려가면 맨 먼저 눌려요.
    let height = try #require(window.window.attachedSheet?.contentView).bounds.height
    for y in stride(from: height, to: 0, by: -10) where opened.project == nil {
      try await window.click(CGPoint(x: 410, y: y))
    }
    #expect(opened.project == "shop")
    #expect(session.directory.value == joined)
    #expect(opened.staysWhileJoining)
    #expect(!opened.isBrowsing)
    window.window.close()
  }
}
