import Foundation
import Observation
import PDDServerApi
import SwiftUI
import Testing
@testable import PDD

/// 프로젝트가 하나면 창의 다른 데서는 Mac이 꺼졌는지 알 수 없어서 화면마다 알려요.
@MainActor
@Suite(.timeLimit(.minutes(1)))
final class MacNoticeTests {
  private static let mac = "11111111-2222-4333-8444-555555555555"

  private let name = "MacNoticeTests-\(UUID())"
  private let defaults: UserDefaults
  private let fake: FakeServer = .init()
  private let session: Session

  init() async throws {
    defaults = try #require(UserDefaults(suiteName: name))
    defaults.set(Self.mac, forKey: "mac")
    session = Session(server: fake.server)
    try fake.answer("getSession", with: Session.Visit.fixture("minji"))
    await session.enter()
  }

  isolated deinit {
    defaults.removePersistentDomain(forName: name)
  }

  private func texts(
    on page: Page,
    of projects: [Components.Schemas.ProjectDto],
    runner: Runner? = nil,
  ) async throws -> [String] {
    let desk = WindowDesk(fake, session: session, workspace: .fixture(projects))
    desk.go(to: page)
    let view = PageView(spot: desk.trail.current, session: session, window: desk)
      .appEnvironment(defaults, session: session, runner: runner)
    let window = try await ViewWindow(view)
    let texts = try await window.written()
    window.window.close()
    return texts
  }

  @Test
  func `프로젝트가 하나여도 그 프로젝트의 화면마다 Mac이 꺼졌거나 없다고 알려요`() async throws {
    let away = Components.Schemas.ProjectDto.fixture(mac: .fixture(online: false))
    for page in [Page.decisions, .ideas, .requests, .features, .map] {
      #expect(try await texts(on: page, of: [away]).contains("작업실 Mac · Nod가 꺼져 있어요"), "\(page)")
      #expect(try await texts(on: page, of: [.fixture(mac: nil)]).contains("연결한 Mac이 없어요"))
      #expect(try await !texts(on: page, of: [.fixture()]).contains { $0.contains("작업실 Mac") })
    }
  }

  @Test
  func `사람마다 자기 Mac에서 일하면 프로젝트의 Mac이 아니라 내 Mac을 두고 알려요`() async throws {
    let theirs = Components.Schemas.ProjectMacDto.fixture(mine: false, online: false)
    let unlinked = Components.Schemas.ProjectDto.fixture(mac: theirs, individual: true)
    #expect(try await texts(on: .ideas, of: [unlinked]).contains("내 Mac을 연결하지 않았어요"))
    let own = Components.Schemas.ProjectDto.fixture(
      mac: theirs,
      individual: true,
      myMac: .fixture(id: "own", name: "내 맥북"),
    )
    #expect(try await !texts(on: .ideas, of: [own]).contains { $0.contains("Mac") })
  }

  @Test
  func `프로젝트가 여럿이면 어느 프로젝트의 Mac인지 적어요`() async throws {
    let away = Components.Schemas.ProjectDto.fixture(mac: .fixture(online: false))
    let cafe = Components.Schemas.ProjectDto.fixture(id: "cafe", name: "Cafe")
    let texts = try await texts(on: .ideas, of: [away, cafe])
    #expect(texts.contains("Shop · 작업실 Mac · Nod가 꺼져 있어요"))
  }

  @Test
  func `이 Mac의 러너가 멈췄으면 꺼져 있다고 하지 않고 까닭을 볼 길을 알려요`() async throws {
    let own = try await own()
    let folders = RunnerFolders(defaults: defaults)
    folders.link("/tmp/Shop", to: "shop", by: "minji")
    let runner = Runner(session: session, folders: folders, program: ["/none"], shell: ["/none"])
    runner.start()
    for await isStopped in Observations({ runner.problem != nil }) where isStopped {
      break
    }
    let texts = try await texts(on: .ideas, of: [own], runner: runner)
    #expect(texts.contains("이 Mac에서 AI가 작업하지 못하고 있어요"))
    #expect(!texts.contains { $0.contains("꺼져 있어요") })
  }

  @Test
  func `서버가 이 Mac에 맡겼는데 이은 폴더가 없으면 꺼져 있다고 하지 않고 폴더를 다시 고르라고 해요`() async throws {
    let texts = try await texts(on: .ideas, of: [own()])
    #expect(texts.contains("이 Mac에 연결한 폴더가 없어요"))
    #expect(texts.contains("프로젝트의 관리자가 설정에서 폴더를 다시 고르면 AI가 작업을 계속해요."))
    #expect(!texts.contains { $0.contains("꺼져 있어요") })
  }

  /// 이 Mac에 맡겼지만 아직 이 Mac이 묻지 않은 프로젝트예요.
  private func own() async throws -> Components.Schemas.ProjectDto {
    let own = Components.Schemas.ProjectDto.fixture(mac: .fixture(id: Self.mac, online: false))
    try fake.answer("getDirectory", with: Directory.fixture([own]))
    await session.directory.refresh()
    return own
  }
}
