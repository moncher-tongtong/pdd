@testable import PDD

extension WindowDesk {
  /// 서버가 알리는 것까지 보려면 그 서버를 잇고 있는 `live`를 줘요.
  convenience init(_ fake: FakeServer, live: Live? = nil) {
    self.init(
      client: fake.client,
      live: ProjectLive(live: live ?? Live(server: fake.server), project: FakeServer.project),
    )
  }
}
