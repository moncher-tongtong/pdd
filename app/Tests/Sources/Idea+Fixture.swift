import PDDApi
@testable import PDD

extension Components.Schemas.IdeaDto {
  static func fixture(
    id: String = "a",
    label: String = "인사 기록 남기기",
    stage: Components.Schemas.IdeaStage = .gathering,
    createdAt: Double = 0,
    opinions: [IdeaDesk.Opinion] = [],
    actions: [Components.Schemas.IdeaActionDto] = [],
  ) -> Self {
    .init(
      label: label,
      body: "언제 인사했는지 나중에 보고 싶어요.",
      id: id,
      author: "민지",
      createdAt: createdAt,
      stage: .init(value1: stage),
      stageLabel: "논의 중",
      opinions: opinions,
      mine: true,
      participants: ["민지"],
      joined: true,
      actions: actions,
    )
  }
}

extension IdeaGroup {
  static func fixture(_ ideas: [Idea]) -> Self {
    .init(label: "논의 중", ideas: ideas)
  }
}
