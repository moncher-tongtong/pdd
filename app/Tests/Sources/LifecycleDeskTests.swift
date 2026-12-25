import AppKit
import Foundation
import PDDServerApi
import SwiftUI
import Testing
@testable import PDD

@MainActor
@Suite(.timeLimit(.minutes(1)))
struct LifecycleDeskTests {
  private static let reason = "진행 중인 작업을 마치거나 취소한 뒤에 보관해 주세요. 진행 중인 작업: 인사말 바꾸기(구현 중)"

  private let cafe: Components.Schemas.ProjectDto = .fixture(id: "cafe", name: "Cafe")
  /// Cafe를 보관한 뒤에 서버가 알려 주는 목록이에요.
  private let left: Directory = .init(workspaces: [
    .fixture([.fixture()], archived: [.init(name: "Cafe", id: "cafe")])
  ])
  private let fake: FakeServer = .init()
  private let session: Session
  private let window: WindowDesk

  init() async throws {
    session = Session(server: fake.server)
    window = WindowDesk(fake, session: session, workspace: .fixture([.fixture(), cafe]))
    try fake.answer("getDirectory", with: Directory.fixture([.fixture(), cafe]))
    await session.directory.refresh()
  }

  /// 창은 목록이 바뀔 때마다 따라가요.
  private func keepUp() throws {
    #expect(try window.keepUp(with: #require(session.directory.value)))
  }

  @Test
  func `보관하면 창이 결정할 일로 가고, 볼 수 없다고 하지 않고 보관됐다고 알려요`() async throws {
    window.choose(project: "cafe")
    try fake.answer("postArchive", status: 204, with: "")
    try fake.answer("getDirectory", with: left)
    #expect(await window.project.lifecycle.archive())
    try keepUp()
    #expect(window.trail.current == Spot(page: .decisions, project: "shop"))
    #expect(window.toaster.toast?.title == "프로젝트가 보관됐어요")
    #expect(window.toaster.toast?.detail == "Cafe")
  }

  @Test
  func `보고 있지 않던 프로젝트를 줄에서 보관해도 알리고, 알리는 것을 가리는 시트를 닫아요`() async throws {
    window.placeSheet = .places
    try fake.answer("postArchive", status: 204, with: "")
    try fake.answer("getDirectory", with: left)
    await window.archive("cafe")
    try keepUp()
    #expect(window.toaster.toast?.title == "프로젝트가 보관됐어요")
    #expect(window.placeSheet == nil)
  }

  @Test
  func `답을 받지 못했거나 다른 창에서 보관했어도, 보관된 것을 알면 볼 수 없다고 하지 않아요`() async {
    let other = WindowDesk(fake, session: session, workspace: window.workspace, project: "cafe")
    fake.fail("postArchive", with: URLError(.networkConnectionLost))
    await window.archive("cafe")
    for window in [window, other] {
      #expect(window.keepUp(with: left))
      #expect(window.toaster.toast?.title == "프로젝트가 보관됐어요")
    }
  }

  @Test
  func `한꺼번에 여럿이 빠지면 보던 프로젝트가 어떻게 됐는지 알려요`() {
    let docs = Components.Schemas.ProjectDto.fixture(id: "docs", name: "Docs")
    let workspace = Components.Schemas.WorkspaceDto.fixture([.fixture(), cafe, docs])
    let left = Directory(workspaces: [
      .fixture([docs], archived: [.init(name: "Cafe", id: "cafe")])
    ])
    for (current, title, name) in [
      (FakeServer.project, "이 프로젝트를 볼 수 없어요", "Shop"),
      ("cafe", "프로젝트가 보관됐어요", "Cafe"),
      ("docs", "프로젝트가 보관됐어요", "Cafe"),
    ] {
      let window = WindowDesk(fake, session: session, workspace: workspace, project: current)
      #expect(window.keepUp(with: left))
      #expect(window.toaster.toast?.title == title)
      #expect(window.toaster.toast?.detail == name)
    }
  }

  @Test
  func `탭 배치의 설정에서 보관하면 시트를 거두고 결정할 일로 가요`() {
    window.arrange(.tabs)
    window.choose(project: "cafe")
    window.go(to: .settings)
    #expect(window.keepUp(with: left))
    #expect(window.trail.current == Spot(page: .decisions, project: "shop"))
  }

  @Test
  func `줄에서 보관하려다 거절되면 시트를 닫았어도 창이 까닭을 알리고, 읽고 나면 남기지 않아요`() async throws {
    try fake.refuse("postArchive", status: 409, because: Self.reason)
    let defaults = try #require(UserDefaults(suiteName: "LifecycleDeskTests"))
    let main = try await ViewWindow(
      MainWindow(session: session, window: window).appEnvironment(defaults, session: session)
    )
    window.placeSheet = .places
    while main.window.attachedSheet == nil {
      try await main.settle()
    }
    let places = try #require(main.window.attachedSheet)
    fake.whileAnswering("postArchive") { [window] in
      await MainActor.run { window.placeSheet = nil }
      while await main.window.attachedSheet != nil {
        try? await main.settle()
      }
    }
    await window.archive("cafe")
    while main.window.attachedSheet == nil {
      try await main.settle()
    }
    #expect(places.attachedSheet == nil)
    #expect(window.refusedArchive?.name == "Cafe")
    #expect(window.refusedArchive?.lifecycle.errand.refusal == Self.reason)
    try await main.answer("확인")
    #expect(window.refusedArchive == nil)
    #expect(window.project("cafe").lifecycle.errand.refusal == nil)
    main.window.close()
  }

  @Test
  func `보관하지 못한 까닭은 설정에 남고, 그 뒤에 프로젝트가 빠지면 볼 수 없다고 알려요`() async throws {
    window.choose(project: "cafe")
    try fake.refuse("postArchive", status: 409, because: Self.reason)
    let lifecycle = window.project.lifecycle
    #expect(await !lifecycle.archive())
    #expect(lifecycle.errand.refusal(of: .archive) == Self.reason)
    #expect(window.keepUp(with: .fixture([.fixture()])))
    #expect(window.toaster.toast?.title == "이 프로젝트를 볼 수 없어요")
  }

  @Test
  func `옮기면 창이 보던 화면 그대로 새 워크스페이스를 봐요`() async throws {
    window.choose(project: "cafe")
    window.open(SettingsSection.project.id, on: .settings)
    try fake.answer("postMove", status: 201, with: cafe)
    try fake.answer("getDirectory", with: Directory(workspaces: [
      .fixture([.fixture()]),
      .fixture(id: "b", title: "연구소", [cafe]),
    ]))
    let spot = window.trail.current
    await window.project.lifecycle.move(to: "b")
    try keepUp()
    #expect(window.workspace.id == "b")
    #expect(window.trail.current == spot)
    #expect(window.toaster.toast == nil)
    let forms = try fake.received("postMove", as: Components.Schemas.MoveFormDto.self)
    #expect(forms == [.init(workspace: "b")])
  }

  @Test
  func `떠 있던 구성원 설정도 프로젝트를 옮기면 옮긴 워크스페이스의 사람을 보여 줘요`() async throws {
    try fake.answer("getWorkspace", with: Workspace.fixture())
    try fake.answer("getWorkspace", of: "b", with: Workspace.crowded)
    let defaults = try #require(UserDefaults(suiteName: "LifecycleDeskTests"))
    let pane = SettingsPane(
      section: .members,
      session: session,
      place: WindowPlace(project: "cafe"),
      project: window.project("cafe"),
      showsTitle: true,
    )
    let settings = try await ViewWindow(
      pane.task { [session] in await session.follow() }.appEnvironment(defaults, session: session)
    )
    let harin = "디자인을 맡은 하린 내보내기"
    #expect(try await !settings.spoken().contains(harin))
    try fake.answer("getDirectory", with: Directory(workspaces: [
      .fixture([.fixture()]),
      .fixture(id: "b", title: "연구소", [cafe]),
    ]))
    await session.directory.refresh()
    try await settings.settle()
    #expect(try await settings.spoken().contains(harin))
    settings.window.close()
  }

  @Test
  func `보관하거나 옮길 수 없는 프로젝트의 설정에는 그 자리가 없어요`() async throws {
    var project = cafe
    for (archivable, destinations, buttons) in [
      (true, [], ["보관하기…"]),
      (false, [.init(id: "b", title: "연구소")], ["옮길 워크스페이스 고르기"]),
      (false, [], []),
    ] as [(Bool, [Components.Schemas.DestinationDto], [String])] {
      project.archivable = archivable
      project.destinations = destinations
      let settings = LifecycleSettings(project: project, lifecycle: window.project.lifecycle)
      #expect(try await ViewWindow(settings).spoken() == buttons)
    }
  }
}
