import PDDApi
@testable import PDD

extension Components.Schemas.RequestStatusDto {
  static func fixture(
    id: String = "a",
    direct: Bool = false,
    place: MapPlace? = nil,
    phase: Components.Schemas.RequestPhase = .drafting,
    group: Components.Schemas.RequestGroup = .drafting,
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
      place: place.map { .init(value1: $0) },
      deployNow: false,
      createdAt: 0,
      mine: true,
      joined: true,
      phase: .init(value1: phase),
      group: .init(value1: group),
      actions: actions.map { .init(kind: .init(value1: $0)) }
        + blocked.map { .init(kind: .init(value1: $0), blocked: "참여자만 할 수 있어요.") },
    )
  }
}
