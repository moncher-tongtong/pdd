extension Decision.Kind {
  var symbol: String {
    switch self {
    case .ask: "questionmark.bubble"
    case .prd: "checkmark.circle"
    case .merge: "arrow.triangle.merge"
    case .build: "hammer"
    case .hosting: "server.rack"
    }
  }

  /// 받아들이는 버튼에 적는 말이에요.
  var approval: String {
    switch self {
    case .ask: "이대로 정하기"
    case .prd,
         .hosting: "확정하기"
    case .merge: "main에 합치기"
    case .build: "이어서 만들기"
    }
  }

  /// 받아들인 뒤에 하는 말이에요.
  var approved: String {
    switch self {
    case .ask: "답을 정했어요"
    case .prd,
         .hosting: "확정했어요"
    case .merge: "합치라고 했어요"
    case .build: "이어서 만들라고 했어요"
    }
  }

  /// 결정하기 전에 살펴볼, 만든 것이 있는 자리예요.
  var section: RequestDesk.Section? {
    switch self {
    case .ask,
         .prd: nil
    case .merge,
         .hosting: .changes
    case .build: .steps
    }
  }
}
