import PDDServerApi
@testable import PDD

extension Work {
  static func fixture(
    _ kind: Components.Schemas.WorkKind = .building,
    in project: String = FakeServer.project,
    since startedAt: Double? = nil,
  ) -> Self {
    .init(
      kind: .init(value1: kind),
      id: "a",
      label: "인사말 바꾸기",
      doing: "구현하고 있어요",
      startedAt: startedAt,
      project: .init(name: project, id: project),
    )
  }
}
