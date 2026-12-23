extension Ballot {
  /// 보내는 동안 보여 줄 말이에요.
  var progress: String {
    switch self {
    case .approve: "확정하는 중"
    case .answer: "정하는 중"
    case .giveBack: "돌려보내는 중"
    }
  }
}
