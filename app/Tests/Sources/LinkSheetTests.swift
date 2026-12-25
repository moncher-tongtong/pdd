import AppKit
import PDDServerApi
import SwiftUI
import Testing
@testable import PDD

@MainActor
@Suite(.timeLimit(.minutes(1)))
final class LinkSheetTests {
  @MainActor
  private final class Opened {
    var project: String?
  }

  private static let mac = "11111111-2222-4333-8444-555555555555"

  private let name = "LinkSheetTests-\(UUID())"
  private let defaults: UserDefaults
  private let fake: FakeServer = .init()
  private let session: Session
  private let opened: Opened = .init()

  /// 앱을 다시 켜면 읽을, 적어 둔 폴더예요.
  private var linked: [String: String] {
    RunnerFolders(defaults: defaults).linked(by: "minji")
  }

  init() async throws {
    defaults = try #require(UserDefaults(suiteName: name))
    defaults.set(Self.mac, forKey: "mac")
    session = Session(server: fake.server)
    try fake.answer("getSession", with: Session.Visit.fixture("minji"))
    try fake.answer("getDirectory", with: Directory.fixture([.fixture()]))
    try fake.answer("putRunner", with: Components.Schemas.RunnerPassDto(token: "열쇠"))
    try fake.answer("postProject", status: 201, with: Components.Schemas.ProjectDto.fixture())
    try fake.answer("putProjectRunner", with: Components.Schemas.ProjectDto.fixture())
    await session.enter()
  }

  isolated deinit {
    defaults.removePersistentDomain(forName: name)
  }

  private func open(_ target: LinkTarget) async throws -> ViewWindow {
    let app = AppFolder(folder: "/tmp/Shop", name: "Shop")
    let sheet = LinkSheet(app: app, target: target) { [opened] in opened.project = $0 }
    return try await ViewWindow(sheet.appEnvironment(defaults, session: session))
  }

  /// 화면에 내놓지 않은 창은 ↩와 esc를 버튼에 넘기지 않아서 버튼에 바로 물어요.
  private func press(_ key: String, in window: ViewWindow) async throws {
    let event = try #require(window.event(key))
    #expect(window.window.performKeyEquivalent(with: event))
    try await window.settle()
  }

  @Test
  func `동의하기 전에는 프로젝트를 만들지 않아요`() async throws {
    let window = try await open(.new(.fixture()))
    try await press("\u{1b}", in: window)
    #expect(fake.receivedCount(of: "putRunner") == 0)
    #expect(fake.receivedCount(of: "postProject") == 0)
    #expect(linked.isEmpty)
    try await press("\r", in: window)
    let forms = try fake.received("postProject", as: Components.Schemas.NewProjectFormDto.self)
    #expect(forms == [.init(workspace: "a", name: "Shop", runner: Self.mac)])
    #expect(linked == ["shop": "/tmp/Shop"])
    #expect(opened.project == "shop")
    window.window.close()
  }

  @Test
  func `서버가 받지 않으면 까닭을 보여 주고 폴더를 잇지 않아요`() async throws {
    let reason = "같은 이름의 프로젝트가 이미 있어요."
    try fake.refuse("postProject", status: 409, because: reason)
    let window = try await open(.new(.fixture()))
    try await press("\r", in: window)
    #expect(try await window.written().contains(reason))
    #expect(linked.isEmpty)
    #expect(opened.project == nil)
    window.window.close()
  }

  @Test
  func `이 Mac이 무엇을 하고 무엇을 보내는지 모두 알려요`() async throws {
    let window = try await open(.new(.fixture()))
    let text = try await window.written().joined(separator: "\n")
    for fact in [
      "Claude나 Codex",
      "프로젝트에 있는 사람이 요청한 것을 모두",
      "(샌드박스) 없이",
      "main",
      "PR을 만들어 합쳐요",
      "App Store 심사",
      "게스트라도",
      "승인 없이",
      "토큰도 이 Mac에",
      "코드의 구조",
      "제품 정의",
      "대화",
      "PRD",
      "파일에 쓴 글",
      "바뀐 코드",
      "스크린샷",
      "플래그와 지표",
      "심사 상태",
      "켜 둔 동안만",
    ] {
      #expect(text.contains(fact), "\(fact)")
    }
    window.window.close()
  }

  @Test
  func `다른 Mac에서 일하던 프로젝트면 먼저 main을 푸시하라고 알리고, 새로 만들지 않고 이어요`() async throws {
    for (mac, warns) in [("other", true), (Self.mac, false)] {
      let project = Components.Schemas.ProjectDto.fixture(mac: .fixture(id: mac))
      let window = try await open(.existing(project))
      #expect(try await window.written().contains { $0.contains("main을 푸시해 주세요") } == warns)
      try await press("\r", in: window)
      window.window.close()
    }
    let forms = try fake.received(
      "putProjectRunner",
      as: Components.Schemas.ProjectRunnerFormDto.self,
    )
    #expect(forms == [.init(runner: Self.mac), .init(runner: Self.mac)])
    #expect(fake.receivedCount(of: "postProject") == 0)
    #expect(linked == ["shop": "/tmp/Shop"])
  }

  @Test
  func `내 Mac으로 이으면 프로젝트의 Mac은 바꾸지 않고, 내가 시킨 일만 한다고 알려요`() async throws {
    try fake.answer("putMyRunner", with: Components.Schemas.ProjectDto.fixture())
    let window = try await open(.mine(.fixture(mac: .fixture(mine: false), individual: true)))
    let text = try await window.written().joined(separator: "\n")
    #expect(text.contains("내가 요청한 대화, 요약, PRD 쓰기, 구현만 해요."))
    #expect(!text.contains("App Store 심사"))
    #expect(!text.contains("main을 푸시해 주세요"))
    try await press("\r", in: window)
    let forms = try fake.received("putMyRunner", as: Components.Schemas.ProjectRunnerFormDto.self)
    #expect(forms == [.init(runner: Self.mac)])
    #expect(fake.receivedCount(of: "putProjectRunner") == 0)
    #expect(linked == ["shop": "/tmp/Shop"])
    window.window.close()
  }
}
