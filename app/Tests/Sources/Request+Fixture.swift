import PDDApi
@testable import PDD

extension Components.Schemas.RequestStatusDto {
  static func fixture(
    id: String = "a",
    direct: Bool = false,
    phase: Components.Schemas.RequestPhase = .drafting,
    actions: [RequestAction] = [],
    blocked: [RequestAction] = [],
  ) -> Self {
    .init(
      id: id,
      label: "인사말 바꾸기",
      idea: "늘 같은 말이에요.",
      direct: direct,
      author: "민지",
      participants: ["민지"],
      deployNow: false,
      createdAt: 0,
      mine: true,
      joined: true,
      phase: .init(value1: phase),
      phaseLabel: "구현을 기다려요",
      actions: actions.map { .init(kind: .init(value1: $0)) }
        + blocked.map { .init(kind: .init(value1: $0), blocked: "참여자만 할 수 있어요.") },
    )
  }
}

extension RequestGroup {
  static func fixture(_ requests: [Request]) -> Self {
    .init(label: "구현", requests: requests)
  }
}
