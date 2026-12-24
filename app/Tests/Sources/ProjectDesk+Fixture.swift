@testable import PDD

extension ProjectDesk {
  convenience init(_ fake: FakeServer, toaster: Toaster = Toaster()) {
    self.init(FakeServer.project, of: Session(server: fake.server), toaster: toaster)
  }
}
