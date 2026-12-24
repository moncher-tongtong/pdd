@testable import PDD

extension DecisionQueue {
  convenience init(_ server: Server) {
    self.init(server: server, workspace: "a", project: FakeServer.project)
  }
}
