import PDDServerApi

extension WindowDesk {
  /// 알린 것을 볼 수 있는 자리를 열어요. 더 볼 수 없는 프로젝트의 것이면 보던 자리에 머물러 알려요.
  func open(_ notice: Notice) {
    let project = notice.project.id
    guard holds(project) else {
      return tellMissing(project, named: notice.project.name, in: session.directory.value)
    }
    switch notice.kind.value1 {
    case .task:
      if let id = notice.taskId {
        open(Decision.ID(project: project, id: id))
      }

    case .answered,
         .chatStopped: openChat(of: notice.requestId, in: project)

    case .prdStopped: openRequest(notice.requestId, showing: .prd, in: project)

    case .released,
         .releaseStopped: go(to: Spot(page: .release, project: project))
    }
  }

  /// 알릴 것이 이미 보이는 자리에 있는지예요.
  func shows(_ notice: Notice) -> Bool {
    switch notice.kind.value1 {
    case .task: page == .decisions && workspace.id == notice.workspace
    case .answered,
         .chatStopped: showsChat(about: notice)
    case .prdStopped: hasOpened(notice) && project.requestDesk.section == .prd
    case .released,
         .releaseStopped: trail.current == Spot(page: .release, project: notice.project.id)
    }
  }

  /// 같은 대화를 PRD에서도, 결정할 일에서도 펼칠 수 있어요.
  private func showsChat(about notice: Notice) -> Bool {
    if let visibleDesk {
      visibleDesk.current?.requestId == notice.requestId
        && visibleDesk.current?.id.project == notice.project.id
        && visibleDesk.panel.isShowing(.chat)
    } else {
      hasOpened(notice) && project.requestDesk.panel.isShowing(.chat)
    }
  }

  private func hasOpened(_ notice: Notice) -> Bool {
    trail.current == Spot(
      page: .requests,
      project: notice.project.id,
      item: notice.requestId,
    )
  }
}
