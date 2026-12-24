extension Ballot {
  /// 보낸 뒤에 보여 줄 말이에요.
  var done: String {
    switch self {
    case .approve: "확정했어요"
    case .answer: "답을 정했어요"
    case .giveBack: "돌려보냈어요"
    }
  }
}
