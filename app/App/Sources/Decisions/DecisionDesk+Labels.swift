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

  var emptyHint: String {
    switch self {
    case .mine: "확정할 PRD, AI의 물음, 보고 합칠 것, 멈춘 구현이 여기에 올라와요."
    case .others: "내 결정을 마치고 다른 사람이 남아 있으면 여기에 있어요."
    case .closed: "받아들이거나 돌려보낸 결정이 여기에 모여요."
    }
  }
}
