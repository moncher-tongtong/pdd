import AppKit
import PDDServerApi
import Testing
@testable import PDD

@MainActor
struct SidebarTests {
  private func rows(in workspace: Components.Schemas.WorkspaceDto) async throws -> [String] {
    let fake = FakeServer()
    try fake.answer(notices: [], at: 1, waiting: 2)
    try fake.answer("getWorkspaceWorks", with: [Work.fixture()])
    try fake.answer("getSession", with: Session.Visit.fixture("민지"))
    let session = Session(server: fake.server)
    await session.enter()
    _ = await session.notices.receive()
    let desk = WindowDesk(fake, session: session, workspace: workspace)
    await desk.works.refresh()
    let defaults = try #require(UserDefaults(suiteName: "SidebarTests"))
    let sidebar = Sidebar(session: session, window: desk, project: desk.project)
    return try await ViewWindow(sidebar.appEnvironment(defaults, session: session)).spoken()
  }

  @Test
  func `프로젝트가 하나고 워크스페이스에 이름이 없으면 묶지 않고 그 프로젝트의 화면을 늘어놓아요`() async throws {
    let rows = try await rows(in: .fixture([.fixture()]))
    #expect(rows == [
      "Shop",
      "아이디어 올리기",
      "검색",
      "업무",
      "결정할 일, 2",
      "아이디어",
      "PRD",
      "배포",
      "제품",
      "기능",
      "기능 맵",
      "진행 중인 작업",
      "인사말 바꾸기, 구현하고 있어요",
      "민지",
    ])
  }

  @Test
  func `프로젝트를 오가면 결정할 일을 맨 위에 두고 지금의 프로젝트만 펼쳐요`() async throws {
    let workspace = Components.Schemas.WorkspaceDto.fixture(
      [.fixture(), .fixture(id: "cafe", name: "Cafe")],
      browsable: true,
    )
    let rows = try await rows(in: workspace)
    #expect(rows == [
      workspace.title,
      "아이디어 올리기",
      "검색",
      "결정할 일, 2",
      "프로젝트",
      "Shop",
      "아이디어",
      "PRD",
      "배포",
      "기능",
      "기능 맵",
      "Cafe",
      "프로젝트 둘러보기",
      "진행 중인 작업",
      "인사말 바꾸기, Shop, 구현하고 있어요",
      "민지",
    ])
  }

  @Test
  func `이은 Mac이 지금 일할 수 없는 프로젝트에만 그 까닭을 붙여요`() async throws {
    let macs: [Components.Schemas.ProjectMacDto?] = [
      .fixture(),
      nil,
      .fixture(online: false),
      .fixture(problem: "폴더가 없어졌어요."),
    ]
    let projects = macs.enumerated().map { index, mac in
      Components.Schemas.ProjectDto.fixture(id: "\(index)", name: "앱 \(index)", mac: mac)
    }
    let rows = try await rows(in: .fixture(projects))
    #expect(rows.filter { $0.hasPrefix("앱 ") } == [
      "앱 0",
      "앱 1, 연결한 Mac이 없어요",
      "앱 2, 작업실 Mac · Nod가 꺼져 있어요",
      "앱 3, 작업실 Mac · 폴더가 없어졌어요.",
    ])
  }
}
