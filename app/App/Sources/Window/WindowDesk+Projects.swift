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

  /// 더 볼 수 없는 프로젝트의 이름을 알려요.
  func warnMissing(_ name: String) {
    toaster.warn("이 프로젝트를 볼 수 없어요", detail: name)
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
