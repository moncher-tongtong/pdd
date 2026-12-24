import PDDServerApi

extension WindowDesk {
  /// 하고 있는 일을 볼 수 있는 자리를 열어요.
  func open(_ work: Work) {
    let project = work.project.id
    switch work.kind.value1 {
    case .summary: open(work.id, on: .ideas, in: project)
    case .reply: openChat(of: work.id, in: project)
    case .prd: openRequest(work.id, showing: .prd, in: project)
    case .release: go(to: Spot(page: .release, project: project))
    case .queued,
         .building,
         .checking,
         .merging,
         .canceling: openRequest(work.id, showing: .steps, in: project)
    }
  }
}
