import Observation
import PDDApi

typealias Idea = Components.Schemas.IdeaDto
typealias Request = Components.Schemas.RequestStatusDto
typealias Team = Components.Schemas.TeamDto
typealias Work = Components.Schemas.WorkDto
/// 아이디어나 작업이 붙은 기능 맵의 자리예요.
typealias MapPlace = Components.Schemas.NamedMapPlaceDto

/// 프로젝트 하나의 서버에서 받은 것과, 그 프로젝트의 화면들이 함께 쓰는 것을 들고 있어요.
@MainActor
@Observable
final class ProjectDesk {
  let server: Server
  let live: Live
  let map: MapDesk
  let ideaDesk: IdeaDesk
  let requestDesk: RequestDesk
  let composer: Composer
  let ideas: Feed<[Idea]>
  let requests: Feed<[Request]>
  let works: Feed<[Work]>
  let team: Feed<Team>
  /// 화면마다 마지막으로 연 것이에요. 목록으로 돌아오면 거기부터 이어 봐요.
  var lastOpened: [Page: String] = [:]

  @ObservationIgnored private var chats: [String: ChatDesk] = [:]

  init(server: Server, toaster: Toaster) {
    let client = server.client
    self.server = server
    live = Live(server: server)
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

  func request(_ id: String) -> Request? {
    requests.value?.first { $0.id == id }
  }

  /// 요청 하나의 대화예요. 처음 찾을 때 만들어서 창이 떠 있는 동안 남겨요.
  func chat(of id: String) -> ChatDesk {
    let chat = chats[id] ?? ChatDesk(requestId: id, server: server)
    chats[id] = chat
    return chat
  }

  /// 서버와 이어 두고, 바뀐 것을 다시 받아요.
  func follow() async {
    async let live: Void = live.run()
    async let map: Void = map.feed.follow(self.live)
    async let ideas: Void = ideas.follow(self.live)
    async let requests: Void = requests.follow(self.live)
    async let works: Void = works.follow(self.live)
    async let team: Void = team.follow(self.live)
    _ = await (live, map, ideas, requests, works, team)
  }
}
