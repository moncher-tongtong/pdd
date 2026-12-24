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
    case .say: "말"
    case .skill: "스킬"
    case .read: "읽음"
    case .edit: "고침"
    case .run: "실행"
    case .failed: "막힘"
    }
  }
}
