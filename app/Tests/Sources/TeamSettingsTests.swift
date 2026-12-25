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
  private let team: Team = .fixture()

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
  func `운영자가 멈춘 사람이면 사람을 바꿀 수 없는 구성원에게도 알려요`() async throws {
    var locked = team
    locked.locked = "하린 님만 바꿀 수 있어요."
    for suspended in [true, nil] {
      let person = TeamPerson(
        id: "jimin",
        name: "지민",
        roles: [],
        manages: false,
        opened: true,
        suspended: suspended,
        guest: false,
      )
      let window = try await ViewWindow(
        MemberRow(person: person, team: locked, desk: TeamDesk(project), session: session)
          .frame(width: 640)
      )
      let isTold = try await window.written().contains("서비스 운영자가 이용을 정지해서 로그인하지 못해요.")
      #expect(isTold == (suspended == true))
      window.window.close()
    }
  }

  @Test
  func `스스로 관리자에서 내려올 때는 묻고 나서 바꿔요`() async throws {
    try fake.answer("putMember", with: team)
    let window = try await ViewWindow(
      MemberRow(person: .fixture(), team: team, desk: TeamDesk(project), session: session)
        .frame(width: 640)
    )
    try await clickDown(window, at: 80)
    #expect(fake.receivedCount(of: "putMember") == 0)
    window.window.close()
  }
}
