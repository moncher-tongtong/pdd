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
    var place: WindowPlace?
    var isBrowsing = true
    var staysWhileJoining = false

    var project: String? {
      get { place?.project }
      set { place = newValue.map(WindowPlace.init(project:)) }
    }
  }

  private let fake: FakeServer = .init()
  private let session: Session
  private let reach: WindowReach = .init()
  private let opened: Opened = .init()
  private let cafe: Components.Schemas.ProjectDto = .fixture(id: "cafe", name: "Cafe")

  init() throws {
    session = Session(server: fake.server)
    try fake.answer("deleteSession", status: 204, with: "")
    try fake.answer("getSession", with: Session.Visit.fixture("minji"))
  }

  private func open(_ project: String) async throws -> ViewWindow {
    try await open(WindowPlace(project: project))
  }

  private func open(_ place: WindowPlace?, sheet: EntrySheet? = nil) async throws -> ViewWindow {
    opened.place = place
    let defaults = try #require(UserDefaults(suiteName: "ServerWindowTests"))
    let window = try await ViewWindow(
      ZStack {
        ServerWindow(
          session: session,
          place: Binding { opened.place } set: { opened.place = $0 },
          sheet: sheet,
        )
        WindowReach.Menu(reach: reach)
      }
      .appEnvironment(defaults, session: session)
    )
    try await window.settle()
    return window
  }

  /// 이 창의 설정에 나오는 내 줄에서 나가요. 버튼은 오른쪽 끝에 있어서, 거기를 위에서부터 눌러 내려가요.
  private func leave(from row: some View) async throws {
    let settings = try await ViewWindow(
      row
        .frame(width: 640)
        .environment(\.openedPlace, Binding { opened.place } set: { opened.place = $0 })
    )
    let height = try #require(settings.window.contentView).bounds.height
    for y in stride(from: height, to: 0, by: -10) where settings.window.attachedSheet == nil {
      try await settings.click(CGPoint(x: 600, y: y))
    }
    try await settings.answer("나가기")
    settings.window.close()
  }

  @Test
  func `서버에 닿지 않으면 까닭을 보여 주고 계속 다시 시도해요`() async throws {
    fake.fail("getSession", with: URLError(.cannotConnectToHost))
    try fake.answer("getDirectory", with: Directory.fixture([.fixture()]))
    let window = try await open("shop")
    #expect(try await window.written().contains("서버가 꺼져 있어요."))
    try fake.answer("getSession", with: Session.Visit.fixture("minji"))
    while reach.window == nil {
      try await window.settle()
    }
    window.window.close()
  }

  @Test
  func `프로젝트를 고르는 사이에 서버와 끊겨도 까닭을 보여 줘요`() async throws {
    try fake.answer("getDirectory", with: Directory.fixture([.fixture(), cafe]))
    let window = try await open(nil)
    fake.fail("getLive", with: URLError(.cannotConnectToHost))
    fake.cutLive()
    while session.live.status != .lost("서버가 꺼져 있어요.") {
      try await window.settle()
    }
    #expect(try await window.written().contains("서버가 꺼져 있어요."))
    window.window.close()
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
  func `프로젝트를 고르는 목록에는 이은 Mac이 켜져 있는지도 나와요`() async throws {
    let away = Components.Schemas.ProjectDto.fixture(
      id: "cafe",
      name: "Cafe",
      mac: .fixture(online: false),
    )
    try fake.answer("getDirectory", with: Directory.fixture([.fixture(), away]))
    let window = try await open(nil)
    let rows = try await window.spoken()
    #expect(rows.contains("Shop, 작업실 Mac · Nod가 켜져 있어요"))
    #expect(rows.contains("Cafe, 작업실 Mac · Nod가 꺼져 있어요"))
    window.window.close()
  }

  @Test
  func `로그인이 풀렸다가 같은 사람이 돌아오면 적던 것부터 이어 쓰고, 다른 사람이면 새로 시작해요`() async throws {
    try fake.answer("getDirectory", with: Directory.fixture([.fixture()]))
    let window = try await open("shop")
    let first = try #require(reach.window)
    first.composer.draft.body = "적던 것"

    try fake.answer("getSession", with: Session.Visit.fixture(nil))
    await session.signOut()
    try await window.settle()
    #expect(reach.window == nil)
    try fake.answer("postSession", status: 201, with: Session.Visit.fixture("minji"))
    await session.signIn()
    try await window.settle()
    #expect(reach.window === first)

    try fake.answer("getSession", with: Session.Visit.fixture(nil))
    await session.signOut()
    try await window.settle()
    try fake.answer("postSession", status: 201, with: Session.Visit.fixture("harin"))
    await session.signIn()
    try await window.settle()
    try await window.settle()
    #expect(reach.window != nil)
    #expect(reach.window?.composer.draft == Draft())
    window.window.close()
  }

  @Test
  func `창에서 프로젝트를 바꾸면 돌아올 자리가 따라가고, 밖에서 바꾸면 창이 따라가요`() async throws {
    try fake.answer("getDirectory", with: Directory.fixture([.fixture(), cafe]))
    let window = try await open("shop")
    let first = try #require(reach.window)
    first.choose(project: "cafe")
    try await window.settle()
    #expect(opened.project == "cafe")
    #expect(fake.address(of: "getMap")?.lastPathComponent == "cafe")
    opened.project = "shop"
    try await window.settle()
    #expect(reach.window === first)
    #expect(first.current == "shop")
    window.window.close()
  }

  @Test
  func `다른 워크스페이스의 프로젝트를 열면 그 워크스페이스의 창으로 새로 시작해요`() async throws {
    try fake.answer("getDirectory", with: Directory(workspaces: [
      .fixture([.fixture()]),
      .fixture(id: "b", title: "연구소", [cafe]),
    ]))
    let window = try await open("shop")
    let first = try #require(reach.window)
    opened.project = "cafe"
    try await window.settle()
    #expect(reach.window !== first)
    #expect(reach.window?.workspace.title == "연구소")
    window.window.close()
  }

  @Test
  func `보던 프로젝트에서 빠지면 남은 프로젝트를 보고, 하나도 남지 않으면 빈 워크스페이스에 머물러요`() async throws {
    try fake.answer("getDirectory", with: Directory.fixture([.fixture(), cafe]))
    let window = try await open("shop")
    let first = try #require(reach.window)
    try fake.answer("getDirectory", with: Directory.fixture([cafe]))
    fake.tellDirectory()
    try await window.settle()
    #expect(reach.window === first)
    #expect(opened.project == "cafe")
    try fake.answer("getDirectory", with: Directory.fixture([]))
    fake.tellDirectory()
    try await window.settle()
    #expect(reach.window == nil)
    #expect(opened.place == WindowPlace(workspace: "a"))
    window.window.close()
  }

  @Test
  func `보던 프로젝트의 워크스페이스까지 볼 수 없게 되면 첫 화면으로 보내지 않고 알리고, 다시 볼 수 있으면 열어요`() async throws {
    try fake.answer("getDirectory", with: Directory.fixture([.fixture()]))
    let window = try await open("shop")
    try fake.answer("getDirectory", with: Directory(organizations: []))
    fake.tellDirectory()
    try await window.settle()
    #expect(reach.window == nil)
    #expect(try await window.written().contains("이 프로젝트를 볼 수 없어요"))
    try fake.answer("getDirectory", with: Directory.fixture([.fixture()]))
    fake.tellDirectory()
    try await window.settle()
    #expect(reach.window?.current == "shop")
    window.window.close()
  }

  @Test
  func `하나뿐이던 프로젝트를 보관하면 빈 워크스페이스에서 무엇을 보관했는지 알려요`() async throws {
    try fake.answer("getDirectory", with: Directory.fixture([.fixture()]))
    let window = try await open("shop")
    let archive = try #require(reach.window).project.lifecycle.archive
    try fake.answer("postArchive", status: 204, with: "")
    try fake.answer("getDirectory", with: Directory(workspaces: [
      .fixture(archived: [.init(name: "Shop", id: "shop")])
    ]))
    #expect(await archive())
    try await window.settle()
    #expect(opened.place == WindowPlace(workspace: "a"))
    #expect(try await window.written().contains("보관한 프로젝트: Shop"))
    window.window.close()
  }

  @Test
  func `꺼져 있는 사이에 보관된 프로젝트로 돌아오면 볼 수 없다고 하지 않고 되살리는 길을 알려요`() async throws {
    let left = Components.Schemas.WorkspaceDto.fixture(
      [cafe],
      archived: [.init(name: "Shop", id: "shop")],
    )
    try fake.answer("getDirectory", with: Directory(organizations: [
      .fixture(workspaces: [left]),
      .fixture(id: "guild", title: "길드", workspaces: [], problem: "이용이 정지된 조직이에요."),
    ]))
    let window = try await open("shop")
    #expect(try await window.written().contains("보관한 프로젝트예요"))
    window.window.close()
  }

  @Test
  func `둘러볼 것이 없는 빈 워크스페이스에서는 둘러보라고 하지 않아요`() async throws {
    for browsable in [true, false] {
      let workspace = Components.Schemas.WorkspaceDto.fixture(browsable: browsable)
      try fake.answer("getDirectory", with: Directory(workspaces: [workspace]))
      await session.directory.refresh()
      let window = try await open(WindowPlace(workspace: "a"))
      #expect(try await window.written().contains { $0.contains("둘러보고") } == browsable)
      window.window.close()
    }
  }

  @Test
  func `빈 워크스페이스에서는 폴더를 열라고 하고, 손님에게만 초대를 기다리라고 해요`() async throws {
    let empty = Components.Schemas.WorkspaceDto.fixture()
    let other = Components.Schemas.WorkspaceDto.fixture(id: "b", [.fixture()])
    let left = { id in
      Components.Schemas.WorkspaceDto.fixture(id: id, archived: [.init(name: "Shop", id: "shop")])
    }
    let folder = "앱 코드가 있는 폴더로 프로젝트를 만들면 여기에 나와요."
    let guides: [(organization: DirectoryOrganization, guide: String)] = [
      (
        .fixture(manages: true, workspaces: [empty, other]),
        "\(folder) 이미 있는 프로젝트는 그 프로젝트의 설정에서 이 워크스페이스로 옮길 수 있어요.",
      ),
      (
        .fixture(manages: true, workspaces: [empty, left("b")]),
        "\(folder) 이미 있는 프로젝트는 그 프로젝트의 설정에서 이 워크스페이스로 옮길 수 있어요.",
      ),
      (.fixture(manages: true, workspaces: [empty]), folder),
      (
        .fixture(manages: true, workspaces: [left("a"), other]),
        "\(folder) 이미 있는 프로젝트는 둘러보고 들어가거나 복원할 수 있어요.",
      ),
      (.fixture(workspaces: [empty, other]), folder),
      (.fixture(workspaces: [.fixture(guest: true)]), "프로젝트에 초대받으면 여기에 나와요."),
    ]
    for (organization, guide) in guides {
      try fake.answer("getDirectory", with: Directory(organizations: [organization]))
      await session.directory.refresh()
      let window = try await open(WindowPlace(workspace: "a"))
      #expect(try await window.written().contains("들어간 프로젝트가 없어요. \(guide)"))
      window.window.close()
    }
  }

  @Test
  func `손님에게는 폴더 열기가 없어요`() async throws {
    for guest in [true, false] {
      let workspace = Components.Schemas.WorkspaceDto.fixture(guest: guest)
      try fake.answer("getDirectory", with: Directory(workspaces: [workspace]))
      await session.directory.refresh()
      let window = try await open(WindowPlace(workspace: "a"))
      #expect(try await window.spoken().contains("앱 폴더로 프로젝트 만들기") == !guest)
      window.window.close()
    }
  }

  @Test
  func `빈 워크스페이스에서 폴더를 이으면, 서버가 답하기 전에 창이 바뀌어도 시트를 한 번만 닫고 새 프로젝트를 열어요`() async throws {
    try fake.answer("getDirectory", with: Directory(workspaces: [.fixture()]))
    try fake.answer("putRunner", with: Components.Schemas.RunnerPassDto(token: "열쇠"))
    try fake.answer("postProject", status: 201, with: Components.Schemas.ProjectDto.fixture())
    // 시트는 들어온 사람이 바뀌면 닫혀요.
    await session.enter()
    await session.directory.refresh()
    let app = AppFolder(folder: "/tmp/Shop", name: "Shop")
    let window = try await open(WindowPlace(workspace: "a"), sheet: .link(app, .fixture()))
    let sheet = try #require(window.window.attachedSheet)
    fake.whileAnswering("postProject") { [fake, opened] in
      try? fake.answer("getDirectory", with: Directory.fixture([.fixture()]))
      fake.tellDirectory()
      while await opened.project == nil {
        try? await window.settle()
      }
    }
    #expect(try sheet.performKeyEquivalent(with: #require(window.event("\r"))))
    while window.window.attachedSheet != nil {
      try await window.settle()
    }
    #expect(window.window.closings == 1)
    #expect(opened.project == "shop")
    #expect(reach.window != nil)
    window.window.close()
  }

  @Test
  func `들어간 프로젝트가 없는 워크스페이스에서도 설정을 열어요`() async throws {
    try fake.answer("getDirectory", with: Directory(workspaces: [.fixture()]))
    let window = try await open(WindowPlace(workspace: "a"))
    let height = try #require(window.window.contentView).bounds.height
    for y in stride(from: 0, to: height, by: 10) where window.window.attachedSheet == nil {
      try await window.click(CGPoint(x: 460, y: y))
    }
    let sheet = try #require(window.window.attachedSheet)
    #expect(!(sheet is NSOpenPanel))
    #expect(opened.place == WindowPlace(workspace: "a"))
    window.window.close()
  }

  @Test
  func `처음 온 사람은 조직을 만들거나 초대 코드를 넣어요`() async throws {
    try fake.answer("getDirectory", with: Directory(organizations: []))
    let window = try await open(nil)
    let ways = try await window.spoken()
    #expect(ways.contains("조직 만들기"))
    #expect(ways.contains("초대 코드 입력"))
    try fake.answer("postOrganization", status: 201, with: Components.Schemas.NewOrganizationDto(
      id: "maker",
      workspace: "a",
    ))
    try fake.answer("getDirectory", with: Directory(workspaces: [.fixture()]))
    let height = try #require(window.window.contentView).bounds.height
    for y in stride(from: height, to: 0, by: -10) where window.window.attachedSheet == nil {
      try await window.click(CGPoint(x: 620, y: y))
    }
    try await window.settle()
    let field = try #require(window.window.attachedSheet?.firstResponder as? NSTextView)
    field.insertText("메이커", replacementRange: NSRange(location: NSNotFound, length: 0))
    try await window.settle()
    field.insertNewline(nil)
    try await window.settle()
    #expect(opened.place == WindowPlace(workspace: "a"))
    #expect(window.window.attachedSheet == nil)
    window.window.close()
  }

  @Test(arguments: [true, false])
  func `멈춘 조직은 까닭을 보여 줘요`(whileOpen: Bool) async throws {
    let suspended = Directory(organizations: [
      .fixture(workspaces: [], problem: "이용이 정지된 조직이에요.")
    ])
    try fake.answer("getDirectory", with: whileOpen ? .fixture([.fixture()]) : suspended)
    let window = try await open("shop")
    if whileOpen {
      try fake.answer("getDirectory", with: suspended)
      fake.tellDirectory()
      try await window.settle()
    }
    #expect(reach.window == nil)
    let shown = try await window.written() + window.spoken()
    for expected in ["메이커", "이용이 정지된 조직이에요.", "조직 만들기", "초대 코드 입력"] {
      #expect(shown.contains(expected))
    }
    window.window.close()
  }

  @Test
  func `들어간 프로젝트가 없는 워크스페이스도 목록에서 열어요`() async throws {
    try fake.answer("getDirectory", with: Directory(workspaces: [
      .fixture(id: "b", title: "연구소"),
      .fixture([.fixture()]),
    ]))
    let window = try await open(nil)
    let place = opened.place
    let height = try #require(window.window.contentView).bounds.height
    for y in stride(from: height, to: 0, by: -10) where opened.place == place {
      try await window.click(CGPoint(x: 620, y: y))
    }
    #expect(opened.place == WindowPlace(workspace: "b"))
    window.window.close()
  }

  @Test
  func `비어 있는 워크스페이스에 머물다가 프로젝트가 생기면 바로 열어요`() async throws {
    let empty = Directory(workspaces: [
      .fixture([.fixture()]),
      .fixture(id: "b", title: "연구소"),
    ])
    try fake.answer("getDirectory", with: empty)
    let place = WindowPlace(workspace: "b")
    let window = try await open(place)
    #expect(opened.place == place)
    #expect(reach.window == nil)
    let grown = Directory(workspaces: [
      .fixture([.fixture()]),
      .fixture(id: "b", title: "연구소", [cafe]),
    ])
    try fake.answer("getDirectory", with: grown)
    fake.tellDirectory()
    try await window.settle()
    #expect(opened.place == WindowPlace(project: "cafe"))
    #expect(reach.window?.workspace.id == "b")
    window.window.close()
  }

  @Test
  func `설정에서 스스로 나가도 창은 그대로라서 다른 프로젝트에 적던 글이 남아요`() async throws {
    try fake.answer("getDirectory", with: Directory.fixture([.fixture(), cafe]))
    let window = try await open("shop")
    let first = try #require(reach.window)
    first.project("cafe").ideaDesk.write("적던 것", on: "a")
    try fake.answer("deleteMember", with: Team.fixture())
    try fake.answer("getDirectory", with: Directory.fixture([cafe]))
    try await leave(from: MemberRow(
      person: .fixture(),
      team: .fixture(),
      desk: TeamDesk(first.project),
      session: session,
    ))
    try await window.settle()
    #expect(reach.window === first)
    #expect(opened.project == "cafe")
    #expect(first.project.ideaDesk.opinion(on: "a") == "적던 것")
    window.window.close()
  }

  @Test
  func `하나뿐이던 프로젝트에서 스스로 나가면 볼 수 없다고 하지 않고 첫 화면으로 가요`() async throws {
    try fake.answer("getDirectory", with: Directory.fixture([.fixture()], guest: true))
    let window = try await open("shop")
    let project = try #require(reach.window).project
    try fake.answer("deleteMember", with: Team.fixture())
    try fake.answer("getDirectory", with: Directory(organizations: []))
    try await leave(from: MemberRow(
      person: .fixture(),
      team: .fixture(),
      desk: TeamDesk(project),
      session: session,
    ))
    try await window.settle()
    #expect(opened.place == nil)
    #expect(try await window.spoken().contains("조직 만들기"))
    window.window.close()
  }

  @Test
  func `보던 조직에서 스스로 나가면 볼 수 없다고 하지 않고 남은 프로젝트를 고르게 해요`() async throws {
    let guild = DirectoryOrganization.fixture(id: "guild", title: "길드", workspaces: [
      .fixture(id: "b", title: "연구소", [cafe])
    ])
    let maker = DirectoryOrganization.fixture(workspaces: [.fixture([.fixture()])])
    try fake.answer("getDirectory", with: Directory(organizations: [maker, guild]))
    let window = try await open("shop")
    try fake.answer("deleteOrganizationPerson", with: Organization.fixture([]))
    try fake.answer("getDirectory", with: Directory(organizations: [guild]))
    try await leave(from: OrganizationPersonRow(
      person: Organization.crowded.people[1],
      roles: Organization.crowded.roles,
      isMe: true,
      desk: OrganizationDesk("maker", of: session),
    ))
    try await window.settle()
    #expect(opened.place == nil)
    #expect(try await window.spoken().contains("Cafe, 작업실 Mac · Nod가 켜져 있어요"))
    window.window.close()
  }

  @Test
  func `이은 Mac이 일할 수 없어도 창은 그대로 떠 있고 받아 둔 것을 볼 수 있어요`() async throws {
    try fake.answer("getDirectory", with: Directory.fixture([.fixture()]))
    try fake.answer("getIdeas", with: [IdeaGroup.fixture([.fixture()])])
    let window = try await open("shop")
    let first = try #require(reach.window)
    let moved = Components.Schemas.ProjectDto.fixture(mac: .fixture(problem: "폴더가 없어졌어요."))
    try fake.answer("getDirectory", with: Directory.fixture([moved]))
    fake.tellDirectory()
    first.go(to: .ideas)
    try await window.settle()
    #expect(reach.window === first)
    #expect(first.workspace.projects == [moved])
    #expect(try await window.spoken().contains { $0.contains("인사 기록 남기기") })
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
          ProjectBrowser(workspace: .fixture(browsable: true), session: session) { [opened] in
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

  @Test
  func `손님도 관리하던 프로젝트를 되살리고, 되살린 프로젝트가 바로 열려요`() async throws {
    let guest = Components.Schemas.WorkspaceDto.fixture(
      archived: [.init(name: "Shop", id: "shop")],
      guest: true,
    )
    try fake.answer("getDirectory", with: Directory(workspaces: [guest]))
    let window = try await ViewWindow(
      Color.clear
        .sheet(isPresented: Binding { opened.isBrowsing } set: { opened.isBrowsing = $0 }) {
          ProjectBrowser(workspace: guest, session: session) { [opened] in opened.project = $0 }
        }
        .task { await session.follow() }
    )
    try await window.settle()
    let restored = Directory.fixture([.fixture()], guest: true)
    fake.whileAnswering("postRestore") { [fake] in
      try? fake.answer("getDirectory", with: restored)
    }
    try fake.answer("postRestore", status: 201, with: Components.Schemas.ProjectDto.fixture())
    let height = try #require(window.window.attachedSheet?.contentView).bounds.height
    for y in stride(from: height, to: 0, by: -10) where opened.isBrowsing {
      try await window.click(CGPoint(x: 410, y: y))
    }
    #expect(opened.project == "shop")
    #expect(!opened.isBrowsing)
    #expect(fake.receivedCount(of: "getWorkspace") == 0)
    window.window.close()
  }
}
