@testable import PDD

extension ProjectDesk {
  convenience init(_ fake: FakeServer, toaster: Toaster = Toaster()) {
    self.init(
      client: fake.client,
      live: ProjectLive(live: Live(server: fake.server), project: FakeServer.project),
      toaster: toaster,
    )
  }
}
