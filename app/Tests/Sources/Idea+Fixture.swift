import PDDApi
@testable import PDD

extension Components.Schemas.IdeaDto {
  static func fixture(
    id: String = "a",
    label: String = "인사 기록 남기기",
    place: MapPlace? = nil,
    stage: Components.Schemas.IdeaStage = .gathering,
    opinions: [IdeaDesk.Opinion] = [],
    actions: [Components.Schemas.IdeaActionDto] = [],
  ) -> Self {
    .init(
      label: label,
      body: "언제 인사했는지 나중에 보고 싶어요.",
      place: place.map { .init(value1: $0) },
      id: id,
      author: "민지",
      createdAt: 0,
      stage: .init(value1: stage),
      opinions: opinions,
      mine: true,
      participants: ["민지"],
      joined: true,
      summaryState: .init(value1: .ready),
      actions: actions,
    )
  }
}
