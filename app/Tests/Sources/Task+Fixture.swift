import PDDApi
@testable import PDD

extension Components.Schemas.TaskDto {
  static func fixture(
    id: String = "a",
    requestId: String = "request",
    label: String = "인사말 바꾸기",
    state: Components.Schemas.TaskState = .waiting,
    ask: Components.Schemas.PrdAskDto? = nil,
    prd: Prd? = nil,
  ) -> Self {
    .init(
      id: id,
      kind: .init(value1: ask == nil ? .prd : .ask),
      requestId: requestId,
      prdVersion: 1,
      label: label,
      topic: "PRD 확정",
      ask: ask.map { .init(value1: $0) },
      createdAt: 0,
      state: .init(value1: state),
      votes: [],
      needs: [],
      proposed: ask?.suggestion,
      mine: state == .waiting,
      prd: prd.map { .init(value1: $0) },
    )
  }
}
