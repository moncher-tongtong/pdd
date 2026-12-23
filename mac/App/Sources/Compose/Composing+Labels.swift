extension Composing.Kind {
  var label: String {
    switch self {
    case .idea: "아이디어"
    case .work: "작업"
    }
  }

  var symbol: String {
    switch self {
    case .idea: Page.ideas.symbol
    case .work: "hammer"
    }
  }

  /// 다른 종류와 무엇이 다른지예요.
  var guide: String {
    switch self {
    case .idea: "팀의 의견을 모아 컨펌하면 PRD를 써요."
    case .work: "의견을 모으지 않고 바로 AI와 PRD를 써요."
    }
  }

  var labelPrompt: String {
    switch self {
    case .idea: "아이디어 이름"
    case .work: "작업 이름"
    }
  }

  var bodyPrompt: String {
    switch self {
    case .idea: "무엇을 하고 싶나요? 떠오르는 만큼만 적으면 AI가 짧게 정리해요."
    case .work: "무엇을 할까요? 짧게 적으면 나머지는 AI가 하나씩 물어요."
    }
  }

  var verb: String {
    switch self {
    case .idea: "올리기"
    case .work: "시작하기"
    }
  }
}
