import PDDApi

extension Components.Schemas.NoticeKind {
  /// 알림의 본문이에요. 제목은 요청의 이름이에요.
  var label: String {
    switch self {
    case .task: "결정할 일이 올라왔어요."
    case .answered: "AI가 답했어요."
    case .chatStopped: "AI가 답을 받다가 멈췄어요. 다시 받아야 해요."
    case .prdStopped: "PRD를 정리하지 못했어요. 다시 정리해야 해요."
    }
  }
}
