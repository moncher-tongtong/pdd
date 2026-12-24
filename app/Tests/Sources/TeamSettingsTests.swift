import AppKit
import PDDApi
import SwiftUI
import Testing
@testable import PDD

@MainActor
@Suite(.timeLimit(.minutes(1)))
struct TeamSettingsTests {
  private let fake: FakeServer = .init()
  private let session: Session
  private let project: ProjectDesk
  private let team: Team = .init(
    roles: [],
    members: [],
    policies: [],
    ideaQuorum: 1,
    me: "minji",
    short: [],
  )

  init() {
    session = Session(server: fake.server)
    project = ProjectDesk(fake)
    project.team.replace(with: team)
  }

  /// `x`를 위에서부터 눌러 내려가다가 시트가 뜨면 멈춰요.
  private func clickDown(_ window: ViewWindow, at x: Double) async throws {
    let height = try #require(window.window.contentView).bounds.height
    for y in stride(from: height, to: 0, by: -10) where window.window.attachedSheet == nil {
      try await window.click(CGPoint(x: x, y: y))
    }
    try #require(window.window.attachedSheet != nil)
  }

  @Test
  func `결정을 적다가 관리자에서 내려와도 시트를 닫을 수 있어요`() async throws {
    let window = try await ViewWindow(
      VStack { TeamSettings(project: project) { DeciderSettings(team: $0, desk: $1) } }
        .frame(width: 640)
    )
    try await clickDown(window, at: 600)
    var locked = team
    locked.locked = "하린 님만 바꿀 수 있어요."
    project.team.replace(with: locked)
    try await window.settle()
    // 버튼은 맨 아래에 늘어서 있어요. 빈 양식이라 ‘더하기’는 꺼져 있고 ‘취소’가 눌려요.
    for x in stride(from: 420, to: 0, by: -20) where window.window.attachedSheet != nil {
      try await window.click(CGPoint(x: x, y: 36))
    }
    #expect(window.window.attachedSheet == nil)
    window.window.close()
  }

  @Test
  func `스스로 관리자에서 내려올 때는 묻고 나서 바꿔요`() async throws {
    let me = TeamPerson(
      id: "minji",
      name: "민지",
      roles: [],
      manages: true,
      opened: true,
      guest: false,
    )
    try fake.answer("putMember", with: team)
    let window = try await ViewWindow(
      MemberRow(person: me, team: team, desk: TeamDesk(project), session: session)
        .frame(width: 640)
    )
    try await clickDown(window, at: 80)
    #expect(fake.receivedCount(of: "putMember") == 0)
    window.window.close()
  }
}
