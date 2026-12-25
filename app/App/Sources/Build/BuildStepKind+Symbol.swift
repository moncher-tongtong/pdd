import PDDApi

extension BuildStep.Kind {
  var symbol: String {
    switch self {
    case .stage: "circle.fill"
    case .say: "text.bubble"
    case .skill: "book"
    case .read: "doc.text"
    case .edit: "square.and.pencil"
    case .run: "terminal"
    case .failed: "exclamationmark.circle.fill"
    }
  }

  var label: String {
    switch self {
    case .stage: "단계"
    case .say: "AI의 말"
    case .skill: "스킬"
    case .read: "파일 읽기"
    case .edit: "파일 수정"
    case .run: "명령 실행"
    case .failed: "오류"
    }
  }
}
