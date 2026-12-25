import PDDServerApi

extension WindowDesk {
  /// 지금의 프로젝트의 이름이에요.
  var projectName: String {
    workspace.project(current)?.name ?? ""
  }

  /// 창이 무엇을 보는지 알리는 이름이에요. 프로젝트 하나만 쓰는 사람에게는 워크스페이스가 드러나지 않아서 프로젝트의 이름을 보여 줘요.
  var title: String {
    workspace.showsProjects ? workspace.title : projectName
  }

  /// 여러 프로젝트에서 모은 것 옆에 적는 이름이에요. 프로젝트 하나만 쓰는 사람에게는 적지 않아요.
  func shownName(of project: String) -> String? {
    workspace.showsProjects ? workspace.project(project)?.name : nil
  }

  /// 더 볼 수 없는 프로젝트를 알려요. 되살릴 수 있으면 보관됐다고 해요.
  func tellMissing(_ id: String, named name: String, in directory: Directory?) {
    if directory?.isArchived(id) == true {
      toaster.show("프로젝트가 보관됐어요", detail: name)
    } else {
      toaster.warn("이 프로젝트를 볼 수 없어요", detail: name)
    }
  }

  /// 프로젝트의 줄에서 시킨 대로 보관해요. 답을 기다리는 사이에 그 줄이 없어지기도 해서, 서버가 받지 않은 까닭은 창이 알려요.
  func archive(_ id: String) async {
    let name = workspace.project(id)?.name ?? ""
    let lifecycle = project(id).lifecycle
    if await lifecycle.archive() {
      uncoverToast()
    } else {
      refusedArchive = (name, lifecycle)
    }
  }

  /// 프로젝트의 줄에서 시킨 대로 알림을 끄거나 켜요.
  func mute(_ id: String, _ isMuted: Bool) async {
    let mute = project(id).mute
    await mute.set(isMuted)
    if let refusal = mute.errand.refusal {
      uncoverToast()
      toaster.warn("알림 설정을 바꾸지 못했어요", detail: refusal)
    }
  }

  /// 프로젝트를 고르는 시트는 토스트를 가려요.
  private func uncoverToast() {
    if placeSheet == .places {
      placeSheet = nil
    }
  }

  /// 이 워크스페이스의 다른 프로젝트로 가는 명령이에요.
  var projectCommands: [PaletteCommand] {
    workspace.projects.filter { $0.id != current }.map { project in
      PaletteCommand(
        id: "project \(project.id)",
        section: .projects,
        title: project.name,
        glyph: .symbol("folder"),
      ) { self.choose(project: project.id) }
    }
  }
}
