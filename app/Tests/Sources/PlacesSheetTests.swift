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
    let shown = try await ViewWindow(sheet.appEnvironment(defaults, session: session))
    return try await shown.spoken() + shown.written()
  }

  @Test
  func `다른 워크스페이스는 조직마다 묶고, 워크스페이스 만들기는 관리하는 조직에만 있어요`() async throws {
    for manages in [true, false] {
      let rows = try await rows(in: Directory(organizations: [
        .fixture(manages: manages, workspaces: [
          .fixture([.fixture()]),
          .fixture(id: "b", title: "연구소"),
        ]),
        .fixture(id: "guild", title: "길드", workspaces: [.fixture(id: "c", title: "모임")]),
      ]))
      let places = ["조직 · 메이커", "연구소", "워크스페이스 만들기…", "조직 · 길드", "모임"]
      let shown = manages ? places : places.filter { $0 != "워크스페이스 만들기…" }
      #expect(rows.filter(places.contains) == shown)
      #expect(rows.contains("조직 만들기…"))
    }
  }

  @Test
  func `멈춘 조직은 워크스페이스 대신 까닭이 나와요`() async throws {
    let rows = try await rows(in: Directory(organizations: [
      .fixture(workspaces: [.fixture([.fixture()])]),
      .fixture(id: "guild", title: "길드", workspaces: [], problem: "이용이 정지된 조직이에요."),
    ]))
    let shown = ["조직 · 메이커", "조직 · 길드", "이용이 정지된 조직이에요."]
    #expect(rows.filter(shown.contains) == ["조직 · 길드", "이용이 정지된 조직이에요."])
  }
}
