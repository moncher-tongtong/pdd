import PDDServerApi

/// 이 사람이 들어간 워크스페이스와 프로젝트예요.
typealias Directory = Components.Schemas.DirectoryDto

extension Directory {
  /// 들어가지 못하는 프로젝트면 없어요.
  func project(_ id: String?) -> Components.Schemas.ProjectDto? {
    workspaces.lazy.flatMap(\.projects).first { $0.id == id }
  }
}
