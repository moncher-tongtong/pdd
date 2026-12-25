import PDDApi

extension AgentJob {
  var title: String {
    switch self {
    case .idea: "아이디어 요약"
    case .chat: "대화"
    case .prd: "PRD 쓰기"
    case .build: "구현"
    }
  }

  var guide: String {
    switch self {
    case .idea: "올린 아이디어를 짧게 요약할 때 사용해요."
    case .chat: "무엇을 만들지 묻고 답하며 정할 때 사용해요."
    case .prd: "대화에서 정한 것을 PRD로 쓸 때 사용해요."
    case .build: "확정한 PRD대로 앱을 만들 때 사용해요."
    }
  }

  var prompt: String {
    switch self {
    case .idea: "예: 세 문장을 넘지 않게 요약해 주세요."
    case .chat: "예: 질문할 때는 이유를 먼저 설명해 주세요."
    case .prd: "예: 규칙은 한 문장으로 짧게 써 주세요."
    case .build: "예: 라이브러리를 새로 추가하지 말아 주세요."
    }
  }
}
