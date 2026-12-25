extension AgentDesk.Owner {
  var title: String {
    switch self {
    case .project: "프로젝트 설정"
    case .mine: "내 설정"
    }
  }

  var guide: String {
    switch self {
    case .project: "모두가 요청한 작업에 적용돼요. 각자 ‘내 설정’에서 다르게 정할 수 있어요."
    case .mine: "내가 요청한 작업에만 적용돼요. 다른 사람의 작업은 바뀌지 않아요."
    }
  }

  var writingGuide: String {
    switch self {
    case .project: "작업을 시작할 때마다 함께 알려 줘요."
    case .mine: "프로젝트 설정에 적은 글과 함께 알려 줘요. 서로 다르면 여기에 적은 것을 따라요."
    }
  }
}
