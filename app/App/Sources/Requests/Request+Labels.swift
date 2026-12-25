import PDDApi

extension Request {
  /// 멈춘 것은 하던 데서 이어서 만들어요.
  var buildTitle: String {
    phase.value1 == .stopped ? "구현 계속하기" : "구현 시작"
  }

  var cancelTitle: String {
    phase.value1 == .merging ? "합치기 취소" : "구현 취소"
  }
}

extension RequestDesk.Section {
  var label: String {
    switch self {
    case .prd: "PRD"
    case .steps: "구현 과정"
    case .changes: "바뀐 코드"
    }
  }

  var symbol: String {
    switch self {
    case .prd: Page.requests.symbol
    case .steps: "list.bullet"
    case .changes: "plus.forwardslash.minus"
    }
  }
}
