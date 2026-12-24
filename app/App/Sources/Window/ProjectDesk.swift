import Observation
import PDDApi

typealias Idea = Components.Schemas.IdeaDto
typealias IdeaGroup = Components.Schemas.IdeaGroupDto
typealias Request = Components.Schemas.RequestStatusDto
typealias RequestGroup = Components.Schemas.StatusGroupDto
typealias Team = Components.Schemas.TeamDto
typealias Work = Components.Schemas.WorkDto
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
  let composer: Composer
  let ideas: Feed<[IdeaGroup]>
  let requests: Feed<[RequestGroup]>
  let plans: Feed<[PlacePlan]>
  let works: Feed<[Work]>
  let team: Feed<Team>
  /// 화면마다 마지막으로 연 것이에요. 목록으로 돌아오면 거기부터 이어 봐요.
  var lastOpened: [Page: String] = [:]

  @ObservationIgnored private var chats: [String: ChatDesk] = [:]

  init(client: Client, live: ProjectLive, toaster: Toaster) {
    self.client = client
    self.live = live
    map = MapDesk(client: client)
    ideas = Feed([.idea, .prd, .task, .team]) { try await client.getIdeas().ok.body.json }
    requests = Feed([.request, .prd, .task, .build, .chat, .team]) {
      try await client.getStatuses().ok.body.json
    }
    plans = Feed([.idea, .request, .prd, .task, .build]) {
      try await client.getPlans().ok.body.json
    }
    works = Feed([.idea, .request, .chat, .prd, .build]) {
      try await client.getWorks().ok.body.json
    }
    team = Feed([.team]) { try await client.getTeam().ok.body.json }
    ideaDesk = IdeaDesk(client: client, ideas: ideas, toaster: toaster)
    requestDesk = RequestDesk(client: client, requests: requests, toaster: toaster)
    composer = Composer(client: client, ideas: ideas, requests: requests, toaster: toaster)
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
    async let plans: Void = plans.follow(live)
    async let works: Void = works.follow(live)
    async let team: Void = team.follow(live)
    _ = await (map, ideas, requests, plans, works, team)
  }
}
