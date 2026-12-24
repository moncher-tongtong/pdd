import Observation
import PDDServerApi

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

  let desk: DecisionDesk
  let composer: Composer
  let toaster: Toaster
  private(set) var arrangement: Arrangement = .sidebar
  /// 새로 올리려고 적고 있는 것이에요.
  var composing: Composing?
  /// 다른 곳으로 가려고 띄운 시트예요.
  var placeSheet: PlaceSheet?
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

  @ObservationIgnored private let session: Session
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
      queue: DecisionQueue(server: session.server, workspace: workspace.id, project: id),
      toaster: toaster,
    )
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

  /// 창이 떠 있는 동안 지금의 프로젝트에서 바뀐 것을 다시 받아요.
  func follow() async {
    let project = project
    async let received: Void = project.follow()
    async let decisions: Void = desk.queue.follow(project.live, in: workspace.id)
    _ = await (received, decisions)
  }

  /// 이 창에서 보는 워크스페이스의 프로젝트인지예요. 막 들어간 프로젝트도 알아봐요.
  func holds(_ project: String) -> Bool {
    session.directory.value?.workspace(of: project)?.id == workspace.id
  }

  /// 더 볼 수 없는 프로젝트의 자리를 지워요. 지금의 프로젝트였으면 무엇이 빠졌는지 알리고 다른 프로젝트로 가요. 볼 프로젝트가 하나도 남지 않으면 거짓이에요.
  func keepUp(with directory: Directory) -> Bool {
    let next = directory.workspace(of: current)
      ?? directory.workspaces.first { $0.id == workspace.id }
    guard let next, let first = next.projects.first else { return false }
    let lost = workspace.projects.filter { next.project($0.id) == nil }
    workspace = next
    guard !lost.isEmpty else { return true }
    let ids = Set(lost.map(\.id))
    trail.forget(ids, leavingTo: Spot(page: .decisions, project: first.id))
    for id in ids {
      projects[id] = nil
    }
    if let missing = lost.first(where: { $0.id == current }) {
      current = trail.latest.lazy.filter { $0.page != .decisions }.compactMap(\.project).first
        ?? first.id
      toaster.warn("이 프로젝트를 볼 수 없어요", detail: missing.name)
    }
    if ids.contains(composer.project.live.project) {
      composer.project = project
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

  /// 탭 배치에서 목록 위로 결정을 열어 두었는지예요. 그 위에 대화까지 펼치고 있을 수 있어서 저절로 다른 결정으로 바꾸지 않아요.
  private var hasDecisionOpen: Bool {
    arrangement == .tabs && !path(in: .decisions).isEmpty
  }

  /// 맨 위의 결정이 바뀌었을 때 고른 것이 없으면 그것을 골라요.
  func selectFirstDecision() {
    if !hasDecisionOpen {
      desk.selectFirstIfNeeded()
    }
  }

  func followOpenDecision() {
    if hasDecisionOpen {
      desk.followRenewal()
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
      project: current,
      item: arrangement == .tabs ? id : nil,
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
    leaveSearch()
  }

  /// 고른 것을 각자 들고 있는 화면에서는 그것을 고르고, 나머지 화면에서는 그것을 열어요. 프로젝트를 주지 않으면 지금의 프로젝트에서 열어요.
  func open(_ id: String, on page: Page, in owner: String? = nil) {
    let owner = owner ?? current
    switch page {
    case .decisions:
      desk.show(id)
      go(to: Spot(page: page, project: owner, item: arrangement == .tabs ? id : nil))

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
  func openRequest(_ id: String, showing section: RequestDesk.Section) {
    project.requestDesk.section = section
    open(id, on: .requests)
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
    if page == .decisions, let id = trail.current.item {
      desk.show(id)
    }
  }

  /// 탭 배치에서는 찾기도 탭이라서, 자리를 옮기면 그 자리의 탭이 보여야 해요.
  private func leaveSearch() {
    if arrangement == .tabs {
      showsCommands = false
    }
  }
}
