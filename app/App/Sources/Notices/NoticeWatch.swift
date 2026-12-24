import Observation
import PDDServerApi

/// 에이전트가 멈추고 나를 기다리는 일이에요.
typealias Notice = Components.Schemas.OverviewNoticeDto

/// 서버 하나에서 나를 기다리는 일을 지켜봐요. 지난번에 받은 뒤로 새로 생긴 일만 전하고, 내가 결정할 차례인 것의 수를 들고 있어요.
@MainActor
@Observable
final class NoticeWatch {
  static let topics: Set<Topic> = [.task, .request, .chat, .prd, .team, .directory]

  /// 마지막으로 받은 것이에요.
  private(set) var latest: Components.Schemas.OverviewNoticesDto?
  @ObservationIgnored private let client: Client

  init(client: Client) {
    self.client = client
  }

  /// 그 워크스페이스에서 내가 결정할 차례인 것의 수예요.
  func waiting(in workspace: String) -> Int {
    Int(latest?.workspaces.first { $0.id == workspace }?.waiting ?? 0)
  }

  /// 새로 생긴 일이에요. 처음에는 어디까지 받았는지만 알아 두고, 받지 못했으면 다음에 받을 때 함께 와요.
  func receive() async -> [Notice] {
    let received = try? await client.getNotices(query: .init(after: latest?.cursor)).ok.body.json
    guard let received else { return [] }
    latest = received
    return received.notices
  }
}
