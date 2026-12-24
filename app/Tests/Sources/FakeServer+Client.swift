import PDDApi
@testable import PDD

extension FakeServer {
  var client: Client {
    server.client(of: Self.project)
  }
}
