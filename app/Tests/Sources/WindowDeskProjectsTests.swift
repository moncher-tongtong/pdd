import Observation
import PDDServerApi
import Testing
@testable import PDD

/// 한 창에서 워크스페이스의 프로젝트를 오가는 것을 봐요.
@MainActor
struct WindowDeskProjectsTests {
  private typealias Project = Components.Schemas.ProjectDto

  private let shop: Project = .fixture()
  private let cafe: Project = .fixture(id: "cafe", name: "Cafe")
  private let fake: FakeServer = .init()
  private let window: WindowDesk

  init() {
    window = WindowDesk(fake, workspace: .fixture([shop, cafe]))
  }

  private var projectCommands: [String] {
    window.commands(matching: "", workspaces: []).flatMap(\.items).map(\.id)
      .filter { $0.hasPrefix("project") }
  }

  private func wait(untilDoing works: [Work]) async {
    for await doing in Observations({ [window] in window.works.value }) where doing == works {
      break
    }
  }

  @Test
  func `다른 프로젝트에 다녀와도 적던 글과 연 것, 옆 패널이 남아요`() {
    window.open("a", on: .ideas)
    window.project.ideaDesk.write("달력처럼 보여 줘요.", on: "a")
    window.project.ideaDesk.panel.toggle(.properties)
    window.choose(project: "cafe")
    #expect(window.trail.current == Spot(page: .ideas, project: "cafe"))
    #expect(window.project.ideaDesk.opinion(on: "a").isEmpty)
    #expect(window.project.lastOpened.isEmpty)
    window.go(to: .map)
    window.choose(project: "shop")
    #expect(window.trail.current == Spot(page: .ideas, project: "shop", item: "a"))
    #expect(window.project.ideaDesk.opinion(on: "a") == "달력처럼 보여 줘요.")
    #expect(!window.project.ideaDesk.panel.isOpen)
    window.choose(project: "cafe")
    #expect(window.page == .map)
  }

  @Test
  func `뒤로와 앞으로는 프로젝트를 건너요`() {
    window.go(to: .requests)
    window.choose(project: "cafe")
    #expect(window.current == "cafe")
    window.goBack()
    #expect(window.trail.current == Spot(page: .requests, project: "shop"))
    #expect(window.current == "shop")
    window.goForward()
    #expect(window.current == "cafe")
  }

  @Test
  func `결정할 일과 설정에 가도 지금의 프로젝트는 그대로이고, 다른 화면은 거기서 열려요`() {
    window.choose(project: "cafe")
    window.choose(.decisions)
    #expect(window.trail.current.project == nil)
    window.open("a", on: .decisions, in: "shop")
    #expect(window.current == "cafe")
    window.go(to: .settings)
    #expect(window.current == "cafe")
    window.choose(.requests)
    #expect(window.trail.current == Spot(page: .requests, project: "cafe"))
  }

  @Test
  func `지금 하는 일을 누르면 그 일을 하는 프로젝트에서 열어요`() {
    window.open(Work.fixture(.building, in: "cafe"))
    #expect(window.trail.current == Spot(page: .requests, project: "cafe", item: "a"))
    #expect(window.project.requestDesk.section == .steps)
    window.open(Work.fixture(.summary))
    #expect(window.trail.current == Spot(page: .ideas, project: "shop", item: "a"))
    window.open(Work.fixture(.release, in: "cafe"))
    #expect(window.trail.current == Spot(page: .release, project: "cafe"))
  }

  @Test(.timeLimit(.minutes(1)))
  func `App Store에 올리기 시작하면 지금 하는 일에 바로 나와요`() async throws {
    try fake.answer("getWorkspaceWorks", with: [Work]())
    async let _: Void = window.session.live.run()
    async let _: Void = window.follow()
    await wait(untilDoing: [])
    let upload = Work.fixture(.release)
    try fake.answer("getWorkspaceWorks", with: [upload])
    fake.tell(.release)
    await wait(untilDoing: [upload])
  }

  @Test
  func `보던 결정의 프로젝트를 볼 수 없게 되면 남은 결정의 맨 위를 봐요`() async throws {
    try fake.answer(tasks: [.fixture(id: "b")], and: ["cafe": [.fixture()]])
    let desk = window.desk
    let there = Decision.ID(project: "cafe", id: "a")
    await desk.queue.list.refresh()
    await desk.queue.feed(of: there).refresh()
    window.open(there)
    #expect(desk.canDecide)
    // 모은 결정은 프로젝트의 목록보다 늦게 올 수 있어요.
    #expect(window.keepUp(with: .fixture([shop])))
    #expect(desk.selection == .init("b"))
    #expect(desk.shown.map(\.id) == [.init("b")])
    #expect(desk.queue.decision(there) == nil)
  }

  @Test
  func `글을 올릴 프로젝트를 볼 수 없게 되면 만들기 창을 닫아서 다른 프로젝트에 올리지 않고, 적던 글은 남겨요`() {
    window.composing = Composing(kind: .idea)
    window.composer.project = window.project("cafe")
    window.composer.draft.body = "적던 것"
    #expect(window.keepUp(with: .fixture([shop])))
    #expect(window.composing == nil)
    #expect(window.composer.draft.body == "적던 것")
    #expect(window.toaster.toast?.detail == "Cafe")
  }

  @Test
  func `목록에 없는 프로젝트를 보고 있으면 목록이 그대로여도 다른 프로젝트로 가요`() {
    window.open("a", on: .ideas, in: "gone")
    #expect(window.keepUp(with: .fixture([shop, cafe])))
    #expect(window.current == "shop")
    #expect(window.page == .decisions)
    #expect(window.toaster.toast?.title == "이 프로젝트를 볼 수 없어요")
  }

  @Test
  func `보던 프로젝트를 볼 수 없게 되면 그 자리를 모두 지우고 결정할 일로 가서 알려요`() {
    window.open("a", on: .ideas)
    window.choose(project: "cafe")
    window.go(to: .map)
    window.go(to: .decisions)
    window.go(to: .map)
    window.composer.project = window.project
    #expect(window.keepUp(with: .fixture([shop])))
    #expect(window.trail.current == Spot(page: .decisions, project: "shop"))
    #expect(window.current == "shop")
    #expect(window.composer.project === window.project)
    #expect(window.toaster.toast?.title == "이 프로젝트를 볼 수 없어요")
    #expect(window.toaster.toast?.detail == "Cafe")
    window.goBack()
    #expect(window.trail.current == Spot(page: .ideas, project: "shop", item: "a"))
    window.goBack()
    #expect(window.trail.current == Spot(page: .decisions, project: "shop"))
    #expect(!window.trail.canGoBack)
  }

  @Test
  func `보지 않던 프로젝트가 빠지면 그 자리만 조용히 지워요`() {
    window.choose(project: "cafe")
    window.choose(project: "shop")
    #expect(window.keepUp(with: .fixture([shop])))
    #expect(window.toaster.toast == nil)
    #expect(window.trail.current == Spot(page: .ideas, project: "shop"))
    window.goBack()
    #expect(window.page == .decisions)
    #expect(!window.trail.canGoBack)
  }

  @Test
  func `볼 프로젝트가 하나도 남지 않으면 창을 그만 보여 줘야 한다고 답해요`() {
    #expect(!window.keepUp(with: .fixture([])))
    #expect(!window.keepUp(with: .init(workspaces: [])))
  }

  @Test
  func `보던 프로젝트를 다른 워크스페이스로 옮기면 창도 그 워크스페이스를 봐요`() {
    window.choose(project: "cafe")
    let there = Components.Schemas.WorkspaceDto.fixture(id: "b", title: "연구소", [cafe])
    #expect(window.keepUp(with: .init(workspaces: [.fixture([shop]), there])))
    #expect(window.workspace.id == "b")
    #expect(window.desk.queue.list.value == nil)
    #expect(window.trail.current == Spot(page: .ideas, project: "cafe"))
    #expect(window.toaster.toast == nil)
  }

  @Test
  func `탭 배치에서 프로젝트를 바꿔도 보던 탭에 머물고, 탭마다 그 프로젝트에서 보던 자리가 나와요`() {
    window.arrange(.tabs)
    window.open("r", on: .requests)
    window.open("a", on: .ideas)
    window.choose(project: "cafe")
    #expect(window.trail.current == Spot(page: .ideas, project: "cafe"))
    #expect(window.path(in: .requests).isEmpty)
    #expect(!window.project.requestDesk.panel.isOpen)
    window.tab = .page(.requests)
    window.choose(project: "shop")
    #expect(window.trail.current == Spot(page: .requests, project: "shop", item: "r"))
    #expect(window.path(in: .ideas) == [Spot(page: .ideas, project: "shop", item: "a")])
  }

  @Test
  func `탭 배치의 결정할 일에서 프로젝트를 고르면 거기서 마지막에 보던 탭으로 가요`() {
    window.arrange(.tabs)
    window.go(to: .requests)
    window.tab = .page(.decisions)
    window.choose(project: "cafe")
    #expect(window.tab == .page(.ideas))
    window.tab = .page(.decisions)
    window.choose(project: "shop")
    #expect(window.tab == .page(.requests))
  }

  @Test
  func `명령 메뉴에는 다른 프로젝트로 가는 것이 있고, 하나뿐이면 없어요`() {
    #expect(projectCommands == ["project cafe"])
    window.choose(project: "cafe")
    #expect(projectCommands == ["project shop"])
    #expect(window.keepUp(with: .fixture([cafe])))
    #expect(projectCommands.isEmpty)
  }
}
