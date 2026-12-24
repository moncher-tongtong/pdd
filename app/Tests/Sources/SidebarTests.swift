import AppKit
import PDDServerApi
import Testing
@testable import PDD

@MainActor
struct SidebarTests {
  private func rows(in workspace: Components.Schemas.WorkspaceDto) async throws -> [String] {
    let fake = FakeServer()
    let session = Session(server: fake.server)
    let desk = WindowDesk(fake, session: session, workspace: workspace)
    let defaults = try #require(UserDefaults(suiteName: "SidebarTests"))
    let sidebar = Sidebar(session: session, window: desk, project: desk.project)
    return try await ViewWindow(sidebar.appEnvironment(defaults)).spoken()
  }

  @Test
  func `프로젝트가 하나고 워크스페이스에 이름이 없으면 묶지 않고 그 프로젝트의 화면을 늘어놓아요`() async throws {
    #expect(try await rows(in: .fixture([.fixture()])) == [
      "Shop",
      "아이디어 올리기",
      "찾기",
      "만드는 일",
      "결정할 일",
      "아이디어",
      "PRD",
      "제품",
      "기능",
      "기능 맵",
      "계정 만들기",
    ])
  }

  @Test
  func `프로젝트를 오가면 결정할 일을 맨 위에 두고 지금의 프로젝트만 펼쳐요`() async throws {
    let workspace = Components.Schemas.WorkspaceDto.fixture(
      [.fixture(), .fixture(id: "cafe", name: "Cafe")],
      open: 1,
    )
    #expect(try await rows(in: workspace) == [
      workspace.title,
      "아이디어 올리기",
      "찾기",
      "결정할 일",
      "프로젝트",
      "Shop",
      "아이디어",
      "PRD",
      "기능",
      "기능 맵",
      "Cafe",
      "프로젝트 둘러보기",
      "계정 만들기",
    ])
  }
}
