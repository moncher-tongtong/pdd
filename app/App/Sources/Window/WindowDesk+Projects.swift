import PDDServerApi

extension WindowDesk {
  /// 지금의 프로젝트의 이름이에요.
  var projectName: String {
    workspace.project(current)?.name ?? ""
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
