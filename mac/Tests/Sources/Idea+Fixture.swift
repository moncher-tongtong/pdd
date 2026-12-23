import PDDApi
@testable import PDD

extension Components.Schemas.IdeaDto {
  static func fixture(
    id: String = "a",
    opinions: [IdeaDesk.Opinion] = [],
    actions: [Components.Schemas.IdeaActionDto] = [],
  ) -> Self {
    .init(
      label: "인사 기록 남기기",
      body: "언제 인사했는지 나중에 보고 싶어요.",
      id: id,
      author: "민지",
      createdAt: 0,
      stage: .init(value1: .gathering),
      opinions: opinions,
      mine: true,
      participants: ["민지"],
      joined: true,
      summaryState: .init(value1: .ready),
      actions: actions,
    )
  }
}
