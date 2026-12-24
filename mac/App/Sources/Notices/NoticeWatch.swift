import Observation
import PDDApi

/// 에이전트가 멈추고 나를 기다리는 일이에요.
typealias Notice = Components.Schemas.NoticeDto

/// 창 하나가 붙은 서버를 지켜보다가, 창을 연 뒤에 새로 생긴 일만 골라요.
@MainActor
final class NoticeWatch {
  let workspace: Workspace
  /// 사람이 지금 이 창을 보고 있는지예요.
  var isFront = false

  private let feed: Feed<[Notice]>
  /// 아직 한 번도 받지 못했으면 없어요.
  private var known: Set<String>?

  init(_ workspace: Workspace) {
    let client = workspace.server.client
    self.workspace = workspace
    feed = Feed([.task, .chat, .prd]) { try await client.getNotices().ok.body.json }
  }

  func follow(_ tell: (Notice) -> Void) async {
    async let received: Void = feed.follow(workspace.live)
    for await notices in Observations({ self.feed.value }) {
      if let notices {
        pick(from: notices).forEach(tell)
      }
    }
    await received
  }

  /// 사람이 이 창에서 그 일을 지금 보고 있는지예요.
  func isShowing(_ notice: Notice) -> Bool {
    isFront && workspace.shows(notice)
  }

  /// 새로 생긴 것만 골라요. 처음 받은 것은 창을 열기 전부터 있던 것이라 고르지 않아요.
  func pick(from notices: [Notice]) -> [Notice] {
    let ids = Set(notices.map(\.id))
    defer { known = ids.union(known ?? []) }
    guard let known else { return [] }
    return notices.filter { !known.contains($0.id) }
  }
}
