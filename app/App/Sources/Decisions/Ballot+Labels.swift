extension Ballot {
  /// 보낸 뒤에 보여 줄 말이에요.
  func done(on kind: Decision.Kind) -> String {
    switch self {
    case .approve,
         .answer: kind.approved
    case .giveBack: kind.gaveBack
    }
  }
}
