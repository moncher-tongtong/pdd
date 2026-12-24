import Foundation
import PDDServerApi
import SwiftUI
import Testing
@testable import PDD

@MainActor
@Suite(.timeLimit(.minutes(1)))
struct ProjectMacSettingsTests {
  @Test
  func `Mac을 이을 수 있는 사람에게만 폴더를 고르는 버튼이 있어요`() async throws {
    let defaults = try #require(UserDefaults(suiteName: "ProjectMacSettingsTests"))
    let session = Session(server: FakeServer().server)
    for linkable in [true, false] {
      var project = Components.Schemas.ProjectDto.fixture()
      project.linkable = linkable
      let settings = ProjectMacSettings(project: project).appEnvironment(defaults, session: session)
      let window = try await ViewWindow(settings)
      #expect(try await window.spoken().contains("이 Mac에 잇기") == linkable)
      window.window.close()
    }
  }
}
