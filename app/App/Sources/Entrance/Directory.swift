import PDDServerApi

/// 이 사람이 들어간 워크스페이스와 프로젝트예요.
typealias Directory = Components.Schemas.DirectoryDto

extension Directory {
  /// 아직 들어가지 않은 프로젝트면 없어요.
  func project(_ id: String?) -> Components.Schemas.ProjectDto? {
    workspaces.lazy.flatMap(\.projects).first { $0.id == id }
  }

  /// 내가 이 프로젝트의 알림을 껐는지예요.
  func isMuted(_ project: String) -> Bool {
    self.project(project)?.muted ?? false
  }

  func workspace(of project: String) -> Components.Schemas.WorkspaceDto? {
    workspaces.first { $0.projects.contains { $0.id == project } }
  }
}

extension Components.Schemas.WorkspaceDto {
  /// 이 워크스페이스에 없는 프로젝트면 없어요.
  func project(_ id: String) -> Components.Schemas.ProjectDto? {
    projects.first { $0.id == id }
  }
}

extension Components.Schemas.WorkspaceDto: @retroactive Identifiable {}
