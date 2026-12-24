import PDDServerApi

extension WindowDesk {
  /// 알린 것을 볼 수 있는 자리를 열어요.
  func open(_ notice: Notice) {
    switch notice.kind.value1 {
    case .task:
      if let id = notice.taskId {
        open(id, on: .decisions)
      }

    case .answered,
         .chatStopped: openChat(of: notice.requestId)

    case .prdStopped: openRequest(notice.requestId, showing: .prd)
    }
  }

  /// 알릴 것이 이미 보이는 자리에 있는지예요.
  func shows(_ notice: Notice) -> Bool {
    switch notice.kind.value1 {
    case .task: page == .decisions
    case .answered,
         .chatStopped: showsChat(of: notice.requestId)
    case .prdStopped: trail.current == project.spot(.requests, notice.requestId)
      && project.requestDesk.section == .prd
    }
  }

  /// 같은 대화를 PRD에서도, 결정할 일에서도 펼칠 수 있어요.
  private func showsChat(of requestId: String) -> Bool {
    if let visibleDesk {
      visibleDesk.current?.requestId == requestId && visibleDesk.panel.isShowing(.chat)
    } else {
      trail.current == project.spot(.requests, requestId)
        && project.requestDesk.panel.isShowing(.chat)
    }
  }
}
