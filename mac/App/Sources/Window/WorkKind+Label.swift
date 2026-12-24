import PDDApi

extension Components.Schemas.WorkKind {
  var label: String {
    switch self {
    case .summary: "아이디어 정리 중"
    case .reply: "AI가 답하는 중"
    case .prd: "PRD 정리 중"
    case .queued: "구현 대기"
    case .building: "구현 중"
    case .checking: "검사 중"
    case .merging: "합치는 중"
    case .canceling: "취소하는 중"
    }
  }
}
