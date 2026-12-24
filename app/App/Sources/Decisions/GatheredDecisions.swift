/// 워크스페이스에서 모은 결정이에요. 나누고 늘어놓는 것은 서버가 해요.
struct GatheredDecisions: Equatable {
  /// 내가 결정할 차례인 것이에요.
  let mine: [Decision]
  /// 다른 사람을 기다리는 것이에요.
  let others: [Decision]
  let closed: [Decision]
  /// 읽지 못해서 빠진 프로젝트가 있으면 알리는 말이에요.
  let problem: String?

  func without(_ projects: Set<String>) -> Self {
    let isKept = { (decision: Decision) in !projects.contains(decision.id.project) }
    return Self(
      mine: mine.filter(isKept),
      others: others.filter(isKept),
      closed: closed.filter(isKept),
      problem: problem,
    )
  }
}
