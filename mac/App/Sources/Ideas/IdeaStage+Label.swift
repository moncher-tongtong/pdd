import PDDApi

extension Components.Schemas.IdeaStage {
  var label: String {
    switch self {
    case .gathering: "논의 중"
    case .drafting: "PRD 작성 중"
    case .deciding: "확정 대기"
    case .settled: "확정"
    }
  }
}
