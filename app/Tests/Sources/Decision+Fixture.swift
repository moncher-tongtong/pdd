@testable import PDD

extension Decision.ID {
  /// 테스트에서 여는 프로젝트의 결정이에요.
  init(_ id: String) {
    self.init(project: FakeServer.project, id: id)
  }
}
