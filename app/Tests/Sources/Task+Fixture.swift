import PDDApi
@testable import PDD

extension Components.Schemas.TaskDto {
  static func fixture(
    id: String = "a",
    requestId: String = "request",
    state: Decision.State = .waiting,
    ask: Decision.Ask? = nil,
  ) -> Self {
    .init(
      id: id,
      kind: .init(value1: ask == nil ? .prd : .ask),
      requestId: requestId,
      prdVersion: 1,
      label: "인사말 바꾸기",
      topic: "PRD 확정",
      ask: ask.map { .init(value1: $0) },
      createdAt: 0,
      state: .init(value1: state),
      votes: [],
      needs: [],
      mine: state == .waiting,
    )
  }
}
