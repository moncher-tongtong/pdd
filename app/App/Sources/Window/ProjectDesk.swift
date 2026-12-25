import Observation
import PDDApi

typealias Idea = Components.Schemas.IdeaDto
typealias IdeaGroup = Components.Schemas.IdeaGroupDto
typealias Request = Components.Schemas.RequestStatusDto
typealias RequestGroup = Components.Schemas.StatusGroupDto
typealias Release = Components.Schemas.ReleaseDto
typealias Team = Components.Schemas.TeamDto
/// 아이디어나 작업이 붙은 기능 맵의 자리예요.
typealias MapPlace = Components.Schemas.NamedMapPlaceDto
/// 기능 맵의 한 자리에 붙은 아이디어와 바로 시작한 작업이에요.
typealias PlacePlan = Components.Schemas.PlacePlanDto

/// 프로젝트 하나에서 받은 것과, 그 프로젝트의 화면들이 함께 쓰는 것을 들고 있어요.
@MainActor
@Observable
final class ProjectDesk {
  let client: Client
  let live: ProjectLive
  let map: MapDesk
  let ideaDesk: IdeaDesk
  let requestDesk: RequestDesk
  let ideas: Feed<[IdeaGroup]>
  let requests: Feed<[RequestGroup]>
  let release: Feed<Release>
  let plans: Feed<[PlacePlan]>
  let team: Feed<Team>
  let agentDesk: AgentDesk
  let mute: MuteDesk
  let lifecycle: LifecycleDesk
  /// 화면마다 마지막으로 연 것이에요. 목록으로 돌아오면 거기부터 이어 봐요.
  var lastOpened: [Page: String] = [:]
  /// 마지막으로 보던 자리예요. 다른 프로젝트에 다녀오면 거기부터 이어 봐요.
  var lastSpot: Spot?

  @ObservationIgnored private var chats: [String: ChatDesk] = [:]

  init(_ id: String, of session: Session, toaster: Toaster) {
    let client = session.server.client(of: id)
    self.client = client
    live = ProjectLive(live: session.live, project: id)
    map = MapDesk(client: client)
    ideas = Feed([.idea, .prd, .task, .team]) { try await client.getIdeas().ok.body.json }
    requests = Feed([.request, .prd, .task, .build, .release, .chat, .team]) {
      try await client.getStatuses().ok.body.json
    }
    release = Feed([.release, .build, .request, .team]) {
      try await client.getRelease().ok.body.json
    }
    plans = Feed([.idea, .request, .prd, .task, .build]) {
      try await client.getPlans().ok.body.json
    }
    team = Feed([.team]) { try await client.getTeam().ok.body.json }
    agentDesk = AgentDesk(client: client)
    mute = MuteDesk(id, of: session)
    lifecycle = LifecycleDesk(id, of: session)
    ideaDesk = IdeaDesk(client: client, project: id, ideas: ideas, toaster: toaster)
    requestDesk = RequestDesk(
      client: client,
      requests: requests,
      release: release,
      toaster: toaster,
    )
  }

  /// 이 프로젝트의 자리예요.
  func spot(_ page: Page, _ item: String) -> Spot {
    Spot(page: page, project: live.project, item: item)
  }

  func setPanels(open: Bool) {
    requestDesk.panel.isOpen = open
    ideaDesk.panel.isOpen = open
  }

  func request(_ id: String) -> Request? {
    requests.value?.flatMap(\.requests).first { $0.id == id }
  }

  /// 요청 하나의 대화예요. 처음 찾을 때 만들어서 창이 떠 있는 동안 남겨요.
  func chat(of id: String) -> ChatDesk {
    let chat = chats[id] ?? ChatDesk(requestId: id, client: client)
    chats[id] = chat
    return chat
  }

  /// 바뀐 것을 다시 받아요.
  func follow() async {
    async let map: Void = map.feed.follow(live)
    async let ideas: Void = ideas.follow(live)
    async let requests: Void = requests.follow(live)
    async let release: Void = release.follow(live)
    async let plans: Void = plans.follow(live)
    async let team: Void = team.follow(live)
    _ = await (map, ideas, requests, release, plans, team)
  }
}
