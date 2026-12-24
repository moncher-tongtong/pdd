import PDDApi

extension WindowDesk {
  /// 에이전트가 하고 있는 일을 볼 수 있는 자리를 열어요.
  func open(_ work: Work) {
    switch work.kind.value1 {
    case .summary: open(work.id, on: .ideas)
    case .reply: openChat(of: work.id)
    case .prd: openRequest(work.id, showing: .prd)
    case .queued,
         .building,
         .checking,
         .merging,
         .canceling: openRequest(work.id, showing: .steps)
    }
  }
}
