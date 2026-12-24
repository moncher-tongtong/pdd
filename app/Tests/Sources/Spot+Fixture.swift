@testable import PDD

extension Spot {
  /// 테스트에서 여는 프로젝트의 자리예요.
  init(page: Page, item: String? = nil) {
    self.init(page: page, project: FakeServer.project, item: item)
  }
}
