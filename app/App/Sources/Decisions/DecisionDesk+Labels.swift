extension DecisionDesk.Tab {
  var label: String {
    switch self {
    case .mine: "내 차례"
    case .others: "다른 사람 차례"
    case .closed: "끝남"
    }
  }

  var emptyLabel: String {
    switch self {
    case .mine: "지금 결정할 일이 없어요"
    case .others: "다른 사람 차례인 결정이 없어요"
    case .closed: "아직 끝난 결정이 없어요"
    }
  }

  var emptyHint: String {
    switch self {
    case .mine: "확정할 PRD, AI의 질문, 확인하고 합칠 것, 멈춘 구현이 여기에 모여요."
    case .others: "다른 사람이 결정해야 하는 것이 여기에 모여요."
    case .closed: "결정이 끝난 PRD, AI의 질문, 구현이 여기에 모여요."
    }
  }
}
