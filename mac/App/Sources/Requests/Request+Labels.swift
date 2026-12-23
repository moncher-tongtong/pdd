import PDDApi

extension Components.Schemas.RequestPhase {
  var label: String {
    switch self {
    case .drafting: "PRD 작성 중"
    case .deciding: "확정 대기"
    case .ready: "구현 전"
    case .queued: "구현 대기"
    case .building: "구현 중"
    case .checking: "검사 중"
    case .asking: "답 기다림"
    case .built: "합치기 전"
    case .merging: "합치는 중"
    case .merged: "합침"
    case .stopped: "구현 멈춤"
    }
  }
}

extension Components.Schemas.RequestGroup {
  var label: String {
    switch self {
    case .review: "보고 합칠 것"
    case .making: "구현"
    case .deciding: "확정 대기"
    case .drafting: "PRD 작성 중"
    case .merged: "합침"
    }
  }
}

extension RequestDesk.Section {
  var label: String {
    switch self {
    case .prd: "PRD"
    case .steps: "구현 과정"
    case .changes: "변경"
    }
  }
}
