import AppKit
import PDDServerApi
import SwiftUI
import Testing
@testable import PDD

/// 들어간 프로젝트가 없는 워크스페이스에서도 설정을 열어요.
@MainActor
@Suite(.timeLimit(.minutes(1)))
struct EntrySettingsTests {
  private let fake: FakeServer = .init()
  private let session: Session

  init() async throws {
    session = Session(server: fake.server)
    try fake.answer("getSession", with: Session.Visit.fixture("minji"))
    try fake.answer("getDirectory", with: Directory(organizations: [
      .fixture(manages: true, workspaces: [.fixture()])
    ]))
    try fake.answer("getWorkspace", with: Workspace.fixture())
    try fake.answer("getOrganization", with: Organization.crowded)
    await session.enter()
    await session.directory.refresh()
  }

  @Test
  func `프로젝트의 묶음만 없고, 계정과 워크스페이스와 조직의 설정은 그대로 있어요`() throws {
    let directory = try #require(session.directory.value)
    let groups = SettingsSection.groups(at: WindowPlace(workspace: "a"), in: directory)
    #expect(groups.map(\.title) == ["나", "워크스페이스 · 민지의 워크스페이스", "조직 · 메이커"])
    #expect(groups.flatMap(\.sections) == [
      .account,
      .appearance,
      .notices,
      .mac,
      .workspace,
      .members,
      .organization("maker"),
      .everyone("maker"),
    ])
  }

  @Test
  func `빈 워크스페이스에서 설정을 열어 사람을 초대해요`() async throws {
    let defaults = try #require(UserDefaults(suiteName: "EntrySettingsTests"))
    let window = try await ViewWindow(
      EntrySettings(workspace: "a", session: session)
        .appEnvironment(defaults, session: session)
        .task { [session] in await session.live.run() }
    )
    #expect(try await window.spoken().contains("로그아웃"))
    #expect(try await !window.spoken().contains("에이전트"))
    // 묶음의 목록에서 아래로 내려가며 옮겨요.
    for _ in 0 ..< 5 {
      try await window.press("j")
    }
    #expect(try await window.spoken().contains("사람 추가하기…"))
    window.window.close()
  }
}
