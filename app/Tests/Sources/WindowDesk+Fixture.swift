import PDDServerApi
@testable import PDD

extension WindowDesk {
  /// 서버가 알리는 것까지 보려면 그 서버를 잇고 있는 `session`을 줘요.
  convenience init(
    _ fake: FakeServer,
    session: Session? = nil,
    workspace: Components.Schemas.WorkspaceDto = .fixture([.fixture()]),
    project: String = FakeServer.project,
  ) {
    self.init(
      session: session ?? Session(server: fake.server),
      workspace: workspace,
      project: project,
    )
  }
}
