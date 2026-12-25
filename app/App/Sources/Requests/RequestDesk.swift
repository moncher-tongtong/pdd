import Observation
import PDDApi

/// 연 요청에서 무엇을 보고 있는지와, 요청마다 받은 것과 시킨 일을 들고 있어요. 다른 요청으로 옮겨 가도 보던 자리를 지켜요.
@MainActor
@Observable
final class RequestDesk {
  /// 본문에 보여 줄 것이에요.
  enum Section: CaseIterable {
    case prd
    case steps
    case changes

    /// 메뉴 막대에서 ⌥⌘과 함께 누르는 숫자예요.
    var number: Character {
      switch self {
      case .prd: "1"
      case .steps: "2"
      case .changes: "3"
      }
    }
  }

  var section: Section = .prd
  let panel: SidePanel = .init()
  /// 지울지 묻고 있는 요청이에요.
  var removing: Request.ID?
  @ObservationIgnored private var prds: [Request.ID: PrdDesk] = [:]
  @ObservationIgnored private var builds: [Request.ID: BuildDesk] = [:]
  @ObservationIgnored private var errands: [Request.ID: Errand<RequestAction>] = [:]

  @ObservationIgnored private let client: Client
  @ObservationIgnored private let requests: Feed<[RequestGroup]>
  @ObservationIgnored private let release: Feed<Release>
  @ObservationIgnored private let toaster: Toaster

  init(
    client: Client,
    requests: Feed<[RequestGroup]>,
    release: Feed<Release>,
    toaster: Toaster,
  ) {
    self.client = client
    self.requests = requests
    self.release = release
    self.toaster = toaster
  }

  func prd(of id: Request.ID) -> PrdDesk {
    let prd = prds[id] ?? PrdDesk(id: id, client: client, toaster: toaster)
    prds[id] = prd
    return prd
  }

  func build(of id: Request.ID) -> BuildDesk {
    let build = builds[id] ?? BuildDesk(
      id: id,
      client: client,
      requests: requests,
      release: release,
    )
    builds[id] = build
    return build
  }

  /// 참여하거나 그만두고 지우는 일이에요. 속성에서 시키든 명령 메뉴에서 시키든 같은 자리에 보여요.
  func errand(on id: Request.ID) -> Errand<RequestAction> {
    let errand = errands[id] ?? Errand()
    errands[id] = errand
    return errand
  }

  /// 고치는 양식이 지금 보이는지예요.
  func isEditing(_ id: Request.ID) -> Bool {
    section == .prd && prd(of: id).editing != nil
  }

  /// 지운 요청의 것을 버려요. 같은 아이디어를 다시 컨펌하면 같은 id로 다시 시작해요.
  func forget(_ id: Request.ID) {
    prds[id] = nil
    builds[id] = nil
  }

  /// 연 요청의 PRD와 기다리는 결정, 결정 기록, 구현을 서버가 바뀔 때마다 다시 받아요.
  func follow(_ id: Request.ID, on live: ProjectLive) async {
    let desk = prd(of: id)
    async let prd: Void = desk.feed.follow(live)
    async let decisions: Void = desk.decisions.follow(live)
    async let records: Void = desk.records.follow(live)
    async let build: Void = build(of: id).build.follow(live)
    _ = await (prd, decisions, records, build)
  }
}
