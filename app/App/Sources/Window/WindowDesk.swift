import Observation
import PDDServerApi

/// 에이전트가 지금 하고 있는 일이에요.
typealias Work = Components.Schemas.OverviewWorkDto

/// 창 하나에서 어느 워크스페이스의 무엇을 보고 있는지를 들고 있어요.
@MainActor
@Observable
final class WindowDesk {
  /// 마지막으로 받은 워크스페이스예요. 보던 프로젝트가 목록에서 빠져도 무엇이 빠졌는지 알아요.
  private(set) var workspace: Components.Schemas.WorkspaceDto
  /// 지금의 프로젝트예요. 결정을 오르내리는 동안 사이드바가 들썩이지 않게, 연 결정의 프로젝트로는 바꾸지 않아요.
  private(set) var current: String
  private(set) var trail: Trail {
    didSet { arrive() }
  }

  let session: Session
  let desk: DecisionDesk
  let composer: Composer
  let toaster: Toaster
  /// 워크스페이스의 모든 프로젝트에서 모은 것이에요.
  private(set) var works: Feed<[Work]>
  private(set) var arrangement: Arrangement = .sidebar
  /// 새로 올리려고 적고 있는 것이에요.
  var composing: Composing?
  /// 다른 곳으로 가려고 띄운 시트예요.
  var placeSheet: PlaceSheet?
  /// 프로젝트의 줄에서 보관하려다 서버가 받지 않은 것이에요. 까닭을 알리고 나면 비워요.
  var refusedArchive: (name: String, lifecycle: LifecycleDesk)?
  /// 명령 메뉴가 뜨면 뒤의 화면이 꺼져요. 그때 적던 칸에 초점이 남아 있으면 명령 메뉴의 칸이 초점을 받지 못해서 먼저 거둬요.
  var showsCommands = false {
    willSet {
      if newValue {
        Editing.end()
      }
    }
    didSet {
      if arrangement == .tabs, showsCommands {
        setPanels(open: false)
      }
    }
  }

  @ObservationIgnored private var projects: [String: ProjectDesk]

  init(session: Session, workspace: Components.Schemas.WorkspaceDto, project id: String) {
    let toaster = Toaster()
    let project = ProjectDesk(id, of: session, toaster: toaster)
    self.session = session
    self.workspace = workspace
    self.toaster = toaster
    current = id
    projects = [id: project]
    desk = DecisionDesk(
      queue: DecisionQueue(server: session.server, workspace: workspace.id),
      toaster: toaster,
    )
    works = Self.works(in: workspace.id, on: session.server)
    composer = Composer(project: project, toaster: toaster)
    // 열 수 없는 프로젝트면 까닭이 나오는 화면부터 보여요.
    let isTroubled = workspace.project(id)?.problem != nil
    trail = Trail(at: Spot(page: isTroubled ? .ideas : .decisions, project: id))
  }

  var page: Page {
    trail.current.page
  }

  /// 지금의 프로젝트에서 받은 것과 적던 것이에요.
  var project: ProjectDesk {
    project(current)
  }

  /// 메뉴와 단축키가 시킬 결정이에요. 결정이 보이지 않는 화면에서는 없어요.
  var visibleDesk: DecisionDesk? {
    page == .decisions && (arrangement == .sidebar || trail.current.isPushed) ? desk : nil
  }

  /// 처음 찾을 때 만들어서 창이 떠 있는 동안 남겨요. 다른 프로젝트에 다녀와도 적던 글과 연 것이 그대로예요.
  func project(_ id: String) -> ProjectDesk {
    if let project = projects[id] {
      return project
    }
    let project = ProjectDesk(id, of: session, toaster: toaster)
    project.setPanels(open: arrangement == .sidebar)
    projects[id] = project
    return project
  }

  /// 창이 떠 있는 동안 워크스페이스의 프로젝트에서 모은 것을 바뀔 때마다 다시 받아요.
  func follow() async {
    async let decisions: Void = desk.queue.list.follow(session.live)
    async let works: Void = works.follow(session.live)
    _ = await (decisions, works)
  }

  /// 연 결정을 바뀔 때마다 다시 받아요. 그 요청이 어디까지 왔는지도 함께 보여서, 지금의 프로젝트가 아니면 요청까지 받아요.
  func follow(_ id: Decision.ID) async {
    let project = project(id.project)
    async let decision: Void = desk.queue.feed(of: id).follow(project.live)
    if id.project != current {
      await project.requests.follow(project.live)
    }
    await decision
  }

  /// 이 창에서 보는 워크스페이스의 프로젝트인지예요. 막 들어간 프로젝트도 알아봐요.
  func holds(_ project: String) -> Bool {
    session.directory.value?.workspace(of: project)?.id == workspace.id
  }

  /// 더 볼 수 없는 프로젝트의 것을 지워요. 지금의 프로젝트였으면 다른 프로젝트로 가고, 거기에 올릴 글을 적고 있었으면 만들기 창을 닫고 글만 남겨요. 어느 쪽이든 무엇이 빠졌는지 알리고, 되살릴 수 있는 것이면 보고 있지 않았어도 보관됐다고 알려요. 볼 프로젝트가 하나도 남지 않으면 거짓이에요.
  func keepUp(with directory: Directory) -> Bool {
    let next = directory.workspace(of: current)
      ?? directory.workspace(workspace.id)
    guard let next, let first = next.projects.first else { return false }
    let former = workspace
    if next.id != former.id {
      desk.queue.move(to: next.id)
      works = Self.works(in: next.id, on: session.server)
    }
    workspace = next
    let lost = Set(former.projects.map(\.id) + [current]).filter { next.project($0) == nil }
    guard !lost.isEmpty else { return true }
    desk.forget(lost)
    trail.forget(lost, leavingTo: Spot(page: .decisions, project: first.id))
    for id in lost {
      projects[id] = nil
    }
    var missing: String?
    if lost.contains(current) {
      missing = current
      current = trail.latest.lazy.filter { $0.page != .decisions }.compactMap(\.project).first
        ?? first.id
      // 탭 배치에서는 설정이 시트라서 알리는 것을 가려요.
      if arrangement == .tabs, page == .settings {
        trail.swap(to: Spot(page: .decisions, project: current))
      }
    }
    let target = composer.project.live.project
    if lost.contains(target) {
      if composing != nil {
        missing = target
        composing = nil
      }
      composer.project = project
    }
    if let told = missing ?? next.archived.map(\.id).first(where: lost.contains) {
      tellMissing(told, named: former.project(told)?.name ?? "", in: directory)
    }
    return true
  }

  /// 창의 크기가 바뀌어 배치가 달라져도 보던 것을 이어서 봐요.
  func arrange(_ arrangement: Arrangement) {
    guard arrangement != self.arrangement else { return }
    self.arrangement = arrangement
    setPanels(open: arrangement == .sidebar)
    if page == .decisions {
      swapDecision(to: desk.current?.id)
    }
  }

  /// 탭 배치에서 보던 결정을 끝내거나 넘기면 자리도 새로 고른 결정으로 옮겨요.
  func followSelection() {
    if arrangement == .tabs, page == .decisions, trail.current.isPushed {
      swapDecision(to: desk.selection)
    }
  }

  private func swapDecision(to id: Decision.ID?) {
    trail.swap(to: Spot(
      page: .decisions,
      project: id?.project ?? current,
      item: arrangement == .tabs ? id?.id : nil,
    ))
  }

  /// 갈 화면을 사람이 골랐을 때 불러요. 이미 보고 있으면 연 것을 닫고 처음으로 돌아가요.
  func choose(_ page: Page) {
    if page == .decisions, self.page == page {
      desk.open(.mine)
    }
    go(to: page)
  }

  /// 갈 프로젝트를 사람이 골랐을 때 불러요. 그 프로젝트에서 마지막에 보던 자리로 가요. 탭 배치에서 프로젝트의 탭을 보고 있었으면 같은 탭에 머물러요.
  func choose(project id: String) {
    if arrangement == .tabs, lastTab != .decisions {
      go(to: spot(under: lastTab, in: id))
    } else {
      go(to: project(id).lastSpot ?? Spot(page: .ideas, project: id))
    }
  }

  func go(to page: Page) {
    go(to: Spot(page: page, project: current))
  }

  func go(to spot: Spot) {
    if arrangement == .tabs, spot != trail.current {
      setPanels(open: false)
    }
    trail.go(to: spot)
    placeSheet = nil
    leaveSearch()
  }

  /// 고른 것을 각자 들고 있는 화면에서는 그것을 고르고, 나머지 화면에서는 그것을 열어요. 프로젝트를 주지 않으면 지금의 프로젝트에서 열어요.
  func open(_ id: String, on page: Page, in owner: String? = nil) {
    let owner = owner ?? current
    switch page {
    case .decisions:
      desk.show(Decision.ID(project: owner, id: id))
      let item = arrangement == .tabs ? desk.selection?.id : nil
      go(to: Spot(page: page, project: owner, item: item))

    case .map:
      project(owner).map.pick(.node(id))
      go(to: Spot(page: page, project: owner))

    case .ideas,
         .requests,
         .features,
         .settings:
      project(owner).lastOpened[page] = id
      go(to: Spot(page: page, project: owner, item: id))
    }
  }

  func open(_ decision: Decision.ID) {
    open(decision.id, on: .decisions, in: decision.project)
  }

  /// 목록에서 지금 연 것의 앞이나 뒤에 있는 것으로 바꿔요.
  func step(by offset: Int, in ids: [String]) {
    guard let index = position(in: ids), ids.indices.contains(index + offset) else { return }
    project.lastOpened[page] = ids[index + offset]
    trail.swap(to: Spot(page: page, project: current, item: ids[index + offset]))
  }

  /// 지금 연 것이 목록의 몇 번째인지예요.
  func position(in ids: [String]) -> Int? {
    ids.firstIndex { $0 == trail.current.item }
  }

  /// 요청을 열고 그 안에서 볼 것까지 골라요.
  func openRequest(
    _ id: String,
    showing section: RequestDesk.Section,
    in owner: String? = nil,
  ) {
    project(owner ?? current).requestDesk.section = section
    open(id, on: .requests, in: owner)
  }

  func openChat(of id: String, in owner: String? = nil) {
    open(id, on: .requests, in: owner)
    project.requestDesk.panel.show(.chat)
  }

  func goBack() {
    trail.goBack()
    settle()
  }

  func goForward() {
    trail.goForward()
    settle()
  }

  /// 간 자리의 프로젝트가 지금의 프로젝트가 돼요.
  private func arrive() {
    let spot = trail.current
    guard spot.page != .decisions, let id = spot.project else { return }
    current = id
    if spot.page.isInProject {
      project.lastSpot = spot
    }
  }

  /// 탭 배치에서는 옆 패널이 본문을 덮는 시트로 떠서, 열어 볼 때까지 접어 두고 다른 자리로 가면 거둬요.
  private func setPanels(open: Bool) {
    desk.panel.isOpen = open
    for project in projects.values {
      project.setPanels(open: open)
    }
  }

  private func settle() {
    leaveSearch()
    if let decision = trail.current.decision {
      desk.show(decision)
    }
  }

  /// 탭 배치에서는 찾기도 탭이라서, 자리를 옮기면 그 자리의 탭이 보여야 해요.
  private func leaveSearch() {
    if arrangement == .tabs {
      showsCommands = false
    }
  }

  private static func works(in workspace: String, on server: Server) -> Feed<[Work]> {
    Feed([.idea, .request, .chat, .prd, .build, .directory]) {
      try await server.client.getWorkspaceWorks(path: .init(id: workspace)).ok.body.json
    }
  }
}
