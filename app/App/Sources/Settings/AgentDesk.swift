import Observation
import PDDApi

typealias AgentJob = Components.Schemas.AgentJob
typealias AgentSetup = Components.Schemas.AgentDto
typealias AgentSetting = Components.Schemas.AgentSettingDto
typealias AgentChoice = Components.Schemas.AgentChoiceDto

/// AI가 하는 일마다 프로젝트의 에이전트 설정과 내 설정을 바꿔요. 서버가 고른 것과 적은 글을 함께 받아서, 앞서 시킨 것이 끝난 뒤의 설정에 다음 것을 고쳐 보내요.
@MainActor
@Observable
final class AgentDesk {
  private typealias Form = Components.Schemas.AgentSettingFormDto

  enum Owner {
    case project
    case mine
  }

  /// 어느 일에 대한 누구의 설정인지예요.
  struct Place: Hashable {
    let job: AgentJob
    let owner: Owner
  }

  /// 저장하는 표시와 저장하지 못한 까닭을 보여 줄 자리예요.
  enum Row: Hashable {
    case choice(Place)
    case guide(Place)
  }

  let setup: Feed<AgentSetup>
  let errands: RowErrands<Row> = .init()
  /// 지금 정하고 있는 일이에요.
  var job: AgentJob = .idea
  /// 고치고 아직 저장하지 않은 글이에요. 다른 일이나 다른 화면을 보고 와도 남아요.
  private(set) var drafts: [Place: String] = [:]

  @ObservationIgnored private let client: Client

  init(client: Client) {
    self.client = client
    setup = Feed([.team, .build]) { try await client.getAgent().ok.body.json }
  }

  /// 모델과 깊이는 에이전트마다 달라서 기본값으로 돌아가요.
  func choose(_ agent: Components.Schemas.AgentId, at place: Place) async {
    await save(.choice(place), at: place) { $0.choice = .init(agent: .init(value1: agent)) }
  }

  func followProject(at place: Place) async {
    await save(.choice(place), at: place) { $0.choice = nil }
  }

  func choose(model: String?, at place: Place) async {
    await save(.choice(place), at: place) { $0.choice?.model = model }
  }

  func choose(effort: Components.Schemas.Effort?, at place: Place) async {
    await save(.choice(place), at: place) {
      $0.choice?.effort = effort.map { .init(value1: $0) }
    }
  }

  func guide(at place: Place) -> String {
    setup.value?.setting(at: place)?.guide ?? ""
  }

  func write(_ guide: String, at place: Place) {
    drafts[place] = guide
    dropUnchangedDraft(at: place)
  }

  func keepDraft(at place: Place) async {
    guard let guide = drafts[place] else { return }
    if await save(.guide(place), at: place, { $0.guide = guide }), drafts[place] == guide {
      drafts[place] = nil
    }
    dropUnchangedDraft(at: place)
  }

  /// 저장한 글과 같아지면 고친 것으로 치지 않아요. 그래야 다른 사람이 바꾼 글이 가려지지 않아요. 저장하는 동안에는 무엇이 저장될지 몰라서 그대로 둬요.
  private func dropUnchangedDraft(at place: Place) {
    guard drafts[place] == guide(at: place), !errands.isRunning(.guide(place)) else { return }
    drafts[place] = nil
    errands.dismissRefusal(.guide(place))
  }

  @discardableResult
  private func save(
    _ row: Row,
    at place: Place,
    _ change: @escaping (inout Form) -> Void,
  ) async -> Bool {
    await errands.run(row) { [client, setup] in
      // 다른 사람이 그사이 바꾼 것을 옛것으로 덮어쓰지 않게 다시 받아요.
      await setup.refresh()
      guard let latest = setup.value?.setting(at: place) else { return }
      var form = Form(
        choice: latest.choice,
        guide: latest.guide,
        job: .init(value1: place.job),
      )
      change(&form)
      let changed =
        switch place.owner {
        case .project: try await client.putAgent(body: .json(form)).ok.body.json
        case .mine: try await client.putMyAgent(body: .json(form)).ok.body.json
        }
      setup.replace(with: changed)
    }
  }
}

extension AgentSetup {
  func setting(at place: AgentDesk.Place) -> AgentSetting? {
    let job = jobs.first { $0.id.value1 == place.job }
    return switch place.owner {
    case .project: job?.project
    case .mine: job?.mine
    }
  }
}
