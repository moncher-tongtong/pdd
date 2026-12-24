import AppKit
import Observation
import PDDApi

typealias Idea = Components.Schemas.IdeaDto
typealias Request = Components.Schemas.RequestStatusDto
typealias Team = Components.Schemas.TeamDto
typealias Work = Components.Schemas.WorkDto
/// 아이디어나 작업이 붙은 기능 맵의 자리예요.
typealias MapPlace = Components.Schemas.NamedMapPlaceDto

/// 창 하나에서 무엇을 보고 있는지와, 여러 화면이 함께 쓰는 것을 들고 있어요.
@MainActor
@Observable
final class Workspace {
  let server: Server
  let live: Live
  let desk: DecisionDesk
  let map: MapDesk
  let ideaDesk: IdeaDesk
  let requestDesk: RequestDesk
  let composer: Composer
  let toaster: Toaster
  let ideas: Feed<[Idea]>
  let requests: Feed<[Request]>
  let works: Feed<[Work]>
  let team: Feed<Team>
  private(set) var trail: Trail = .init(at: Spot(page: .decisions))
  /// 화면마다 마지막으로 연 것이에요. 목록으로 돌아오면 거기부터 이어 봐요.
  private(set) var lastOpened: [Page: String] = [:]
  /// 새로 올리려고 적고 있는 것이에요.
  var composing: Composing?
  /// 명령 메뉴가 뜨면 뒤의 화면이 꺼져요. 그때 적던 칸에 초점이 남아 있으면 명령 메뉴의 칸이 초점을 받지 못해서 먼저 거둬요.
  var showsCommands = false {
    willSet {
      if newValue {
        NSApp.keyWindow?.makeFirstResponder(nil)
      }
    }
  }

  @ObservationIgnored private var chats: [String: ChatDesk] = [:]

  init(server: Server) {
    let client = server.client
    let toaster = Toaster()
    self.server = server
    self.toaster = toaster
    live = Live(server: server)
    desk = DecisionDesk(queue: DecisionQueue(server: server), toaster: toaster)
    map = MapDesk(server: server)
    ideas = Feed([.idea, .prd, .task, .team]) { try await client.getIdeas().ok.body.json }
    requests = Feed([.request, .prd, .task, .build, .chat, .team]) {
      try await client.getStatuses().ok.body.json
    }
    works = Feed([.idea, .request, .chat, .prd, .build]) {
      try await client.getWorks().ok.body.json
    }
    team = Feed([.team]) { try await client.getTeam().ok.body.json }
    ideaDesk = IdeaDesk(server: server, ideas: ideas, toaster: toaster)
    requestDesk = RequestDesk(server: server, requests: requests, toaster: toaster)
    composer = Composer(server: server, ideas: ideas, requests: requests, toaster: toaster)
  }

  var page: Page {
    trail.current.page
  }

  /// 메뉴와 단축키가 시킬 결정이에요. 결정이 보이지 않는 화면에서는 없어요.
  var visibleDesk: DecisionDesk? {
    page == .decisions ? desk : nil
  }

  func request(_ id: String) -> Request? {
    requests.value?.first { $0.id == id }
  }

  /// 창이 떠 있는 동안 서버와 이어 두고, 바뀐 것을 다시 받아요.
  func follow() async {
    async let live: Void = live.run()
    async let decisions: Void = desk.queue.follow(self.live)
    async let map: Void = map.feed.follow(self.live)
    async let ideas: Void = ideas.follow(self.live)
    async let requests: Void = requests.follow(self.live)
    async let works: Void = works.follow(self.live)
    async let team: Void = team.follow(self.live)
    _ = await (live, decisions, map, ideas, requests, works, team)
  }

  func go(to page: Page) {
    trail.go(to: Spot(page: page))
  }

  /// 고른 것을 각자 들고 있는 화면에서는 그것을 고르고, 나머지 화면에서는 그것을 열어요.
  func open(_ id: String, on page: Page) {
    switch page {
    case .decisions:
      desk.show(id)
      go(to: page)

    case .map:
      map.pick(.node(id))
      go(to: page)

    case .ideas,
         .requests,
         .features,
         .settings:
      lastOpened[page] = id
      trail.go(to: Spot(page: page, item: id))
    }
  }

  /// 목록에서 지금 연 것의 앞이나 뒤에 있는 것으로 바꿔요.
  func step(by offset: Int, in ids: [String]) {
    guard let index = position(in: ids), ids.indices.contains(index + offset) else { return }
    lastOpened[page] = ids[index + offset]
    trail.swap(to: Spot(page: page, item: ids[index + offset]))
  }

  /// 지금 연 것이 목록의 몇 번째인지예요.
  func position(in ids: [String]) -> Int? {
    ids.firstIndex { $0 == trail.current.item }
  }

  /// 요청을 열고 그 안에서 볼 것까지 골라요.
  func openRequest(_ id: String, showing section: RequestDesk.Section) {
    requestDesk.section = section
    open(id, on: .requests)
  }

  /// 요청 하나의 대화예요. 처음 찾을 때 만들어서 창이 떠 있는 동안 남겨요.
  func chat(of id: String) -> ChatDesk {
    let chat = chats[id] ?? ChatDesk(requestId: id, server: server)
    chats[id] = chat
    return chat
  }

  func openChat(of id: String) {
    requestDesk.panel.show(.chat)
    open(id, on: .requests)
  }

  /// 에이전트가 하고 있는 일을 볼 수 있는 자리를 열어요.
  func open(_ work: Work) {
    switch work.kind.value1 {
    case .summary: open(work.id, on: .ideas)
    case .reply: openChat(of: work.id)
    case .prd: openRequest(work.id, showing: .prd)
    case .queued,
         .building,
         .checking,
         .merging,
         .canceling: openRequest(work.id, showing: .steps)
    }
  }

  func goBack() {
    trail.goBack()
  }

  func goForward() {
    trail.goForward()
  }
}
