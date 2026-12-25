import Foundation
import PDDServerApi
import SwiftUI
import Testing
@testable import PDD

@MainActor
@Suite(.timeLimit(.minutes(1)))
struct MapSyncTests {
  @Test
  func `CI를 연결하지 않았으면 맵과 기능 화면에서만 알려요`() async throws {
    let defaults = try #require(UserDefaults(suiteName: "MapSyncTests"))
    let fake = FakeServer()
    let session = Session(server: fake.server)
    let unlinked = Components.Schemas.MapSyncDto.unlinked
    let problem = try #require(unlinked.problem)
    let project = Components.Schemas.ProjectDto.fixture(mapSync: unlinked)
    for (page, shows) in [(Page.map, true), (.features, true), (.ideas, false)] {
      let desk = WindowDesk(fake, session: session, workspace: .fixture([project]))
      desk.go(to: page)
      let view = PageView(spot: desk.trail.current, session: session, window: desk)
        .appEnvironment(defaults, session: session)
      let window = try await ViewWindow(view)
      #expect(try await window.written().contains(problem) == shows, "\(page)")
      window.window.close()
    }
  }

  @Test
  func `앱이 GitHub에 있을 때만 설정에서 워크플로를 복사할 수 있어요`() async throws {
    let defaults = try #require(UserDefaults(suiteName: "MapSyncTests"))
    let session = Session(server: FakeServer().server)
    var local = Components.Schemas.MapSyncDto.unlinked
    local.workflow = nil
    for sync in [.unlinked, local] {
      let settings = MapSyncSettings(sync: .init(value1: sync))
        .appEnvironment(defaults, session: session)
      let window = try await ViewWindow(settings)
      #expect(try await window.spoken().contains("워크플로 복사") == (sync.workflow != nil))
      window.window.close()
    }
  }
}
