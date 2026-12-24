import Foundation
import PDDServerApi
import SwiftUI
import Testing
@testable import PDD

@MainActor
@Suite(.timeLimit(.minutes(1)))
struct PlacesSheetTests {
  private func rows(in directory: Directory) async throws -> [String] {
    let fake = FakeServer()
    try fake.answer("getDirectory", with: directory)
    let session = Session(server: fake.server)
    await session.directory.refresh()
    let window = try WindowDesk(
      fake,
      session: session,
      workspace: #require(directory.workspace(of: FakeServer.project)),
    )
    let defaults = try #require(UserDefaults(suiteName: "PlacesSheetTests"))
    let sheet = PlacesSheet(session: session, window: window)
    return try await ViewWindow(sheet.appEnvironment(defaults, session: session)).spoken()
  }

  @Test
  func `다른 워크스페이스는 조직의 이름으로 묶고, 만들 수 있는 사람에게만 만들기가 있어요`() async throws {
    var directory = Directory.organized
    var rows = try await rows(in: directory)
    #expect(try rows.contains(#require(directory.organization).value1.title))
    #expect(rows.contains("연구소"))
    #expect(rows.contains("워크스페이스 만들기…"))
    #expect(rows.contains("프로젝트 둘러보기"))
    directory.organization = nil
    directory.newWorkspace = nil
    rows = try await self.rows(in: directory)
    #expect(rows.contains("다른 워크스페이스"))
    #expect(!rows.contains("워크스페이스 만들기…"))
  }
}
