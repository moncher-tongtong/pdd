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
    let suite = "PlacesSheetTests-\(UUID())"
    let defaults = try #require(UserDefaults(suiteName: suite))
    defer { defaults.removePersistentDomain(forName: suite) }
    let servers = PDD.Servers(defaults: defaults, transport: fake)
    let url = try #require(URL(string: "http://127.0.0.1:3000"))
    let place = WindowPlace(server: .remote(url), project: FakeServer.project)
    // 이름을 정하지 않은 조직의 서버가 여럿이어도 제목은 하나예요.
    for port in 3001...3002 {
      let url = try #require(URL(string: "http://127.0.0.1:\(port)"))
      servers.remember(WindowPlace(server: .remote(url)))
      await servers.session(at: url).directory.refresh()
    }
    servers.remember(place)
    let session = servers.session(at: url)
    await session.directory.refresh()
    let window = try WindowDesk(
      fake,
      session: session,
      workspace: #require(directory.workspace(of: FakeServer.project)),
    )
    let sheet = PlacesSheet(session: session, window: window)
    return try await ViewWindow(
      sheet.environment(\.openedPlace, .constant(place)).appEnvironment(defaults, servers: servers)
    )
    .spoken()
  }

  @Test
  func `다른 워크스페이스는 조직의 이름으로 묶고, 만들 수 있는 사람에게만 만들기가 있어요`() async throws {
    var directory = Directory.organized
    var rows = try await rows(in: directory)
    #expect(try rows.contains(#require(directory.organization).value1.title))
    #expect(rows.contains("워크스페이스 만들기…"))
    #expect(rows.contains("프로젝트 둘러보기"))
    directory.organization = nil
    directory.newWorkspace = nil
    rows = try await self.rows(in: directory)
    #expect(rows.count { $0 == "다른 워크스페이스" } == 1)
    #expect(!rows.contains("워크스페이스 만들기…"))
  }
}
