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
      #expect(try await window.spoken().contains("이 Mac 연결하기") == linkable)
      window.window.close()
    }
  }

  @Test
  func `앱이 GitHub에 있으면 관리자가 아니어도 자기 Mac을 잇고, 프로젝트의 Mac을 이은 사람은 따로 잇지 않아요`() async throws {
    let defaults = try #require(UserDefaults(suiteName: "ProjectMacSettingsTests"))
    let session = Session(server: FakeServer().server)
    for (isIndividual, mine, shows) in [
      (true, false, true),
      (true, true, false),
      (false, false, false),
    ] {
      var project = Components.Schemas.ProjectDto.fixture(
        mac: .fixture(mine: mine),
        individual: isIndividual,
        myMac: mine ? .fixture() : nil,
      )
      project.linkable = false
      let settings = ProjectMacSettings(project: project).appEnvironment(defaults, session: session)
      let window = try await ViewWindow(settings)
      #expect(try await window.written().contains("내 Mac") == shows)
      #expect(try await window.spoken().contains("이 Mac 연결하기") == shows)
      window.window.close()
    }
  }
}
