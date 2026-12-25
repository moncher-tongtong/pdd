import PDDApi
@testable import PDD

extension Components.Schemas.TaskDto {
  /// `kind`를 적지 않으면 물음이 있는지로 정해요.
  static func fixture(
    id: String = "a",
    kind: Components.Schemas.TaskKind? = nil,
    requestId: String = "request",
    label: String = "인사말 바꾸기",
    state: Components.Schemas.TaskState = .waiting,
    ask: Components.Schemas.PrdAskDto? = nil,
    reason: String? = nil,
    prd: Prd? = nil,
    toSee: [Components.Schemas.ScreenRuleDto]? = nil,
    serverPlan: Components.Schemas.ServerPlanDto? = nil,
  ) -> Self {
    .init(
      id: id,
      kind: .init(value1: kind ?? (ask == nil ? .prd : .ask)),
      requestId: requestId,
      prdVersion: 1,
      label: label,
      topic: "PRD 확정",
      ask: ask.map { .init(value1: $0) },
      reason: reason,
      createdAt: 0,
      state: .init(value1: state),
      votes: [],
      needs: [],
      proposed: ask?.suggestion,
      mine: state == .waiting,
      prd: prd.map { .init(value1: $0) },
      toSee: toSee,
      serverPlan: serverPlan.map { .init(value1: $0) },
    )
  }
}
