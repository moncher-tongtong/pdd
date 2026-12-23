import PDDApi

extension Workspace {
  /// 알린 것을 볼 수 있는 자리를 열어요.
  func open(_ notice: Notice) {
    switch notice.kind.value1 {
    case .task: open(notice.id, on: .decisions)
    case .answered,
         .chatStopped: openChat(of: notice.requestId)
    case .prdStopped: openRequest(notice.requestId, showing: .prd)
    }
  }

  /// 알릴 것이 이미 보이는 자리에 있는지예요.
  func shows(_ notice: Notice) -> Bool {
    let isOpen = trail.current == Spot(page: .requests, item: notice.requestId)
    return switch notice.kind.value1 {
    case .task: page == .decisions
    case .answered,
         .chatStopped: isOpen && requestDesk.showsPanel && requestDesk.panel == .chat
    case .prdStopped: isOpen && requestDesk.section == .prd
    }
  }
}
