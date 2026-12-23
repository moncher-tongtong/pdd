extension DecisionDesk.Tab {
  var label: String {
    switch self {
    case .mine: "내 차례"
    case .others: "기다리는 중"
    case .closed: "끝남"
    }
  }

  var emptyLabel: String {
    switch self {
    case .mine: "지금 결정할 일이 없어요"
    case .others: "다른 사람을 기다리는 결정이 없어요"
    case .closed: "아직 끝난 결정이 없어요"
    }
  }
}
