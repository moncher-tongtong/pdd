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
    case .ask: "이 답으로 정하기"
    case .prd,
         .hosting: "확정하기"
    case .merge: "main에 합치기"
    case .build: "구현 계속하기"
    }
  }

  /// 받아들인 뒤에 하는 말이에요.
  var approved: String {
    switch self {
    case .ask: "답을 정했어요"
    case .prd,
         .hosting: "확정했어요"
    case .merge: "main에 합치기로 했어요"
    case .build: "구현을 계속하기로 했어요"
    }
  }

  /// 끝난 결정에 상태로 적는 말이에요.
  var approvedState: String {
    switch self {
    case .ask: "답함"
    case .prd,
         .hosting: "확정함"
    case .merge,
         .build: "승인함"
    }
  }

  var givingBack: String {
    self == .ask ? "대화에서 정하기" : "수정 요청하기"
  }

  var gaveBack: String {
    self == .ask ? "대화에서 정하기로 했어요" : "수정을 요청했어요"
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
