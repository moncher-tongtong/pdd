import PDDServerApi

/// 이 사람이 있는 조직마다, 거기에서 들어간 워크스페이스와 프로젝트예요.
typealias Directory = Components.Schemas.DirectoryDto
typealias DirectoryOrganization = Components.Schemas.DirectoryOrganizationDto

extension Directory {
  /// 모든 조직의 워크스페이스예요.
  var workspaces: [Components.Schemas.WorkspaceDto] {
    organizations.flatMap(\.workspaces)
  }

  /// 아직 들어가지 않은 프로젝트면 없어요.
  func project(_ id: String?) -> Components.Schemas.ProjectDto? {
    workspaces.lazy.flatMap(\.projects).first { $0.id == id }
  }

  /// 내가 이 프로젝트의 알림을 껐는지예요.
  func isMuted(_ project: String) -> Bool {
    self.project(project)?.muted ?? false
  }

  /// 이 사람에게 보이지 않는 워크스페이스면 없어요.
  func workspace(_ id: String?) -> Components.Schemas.WorkspaceDto? {
    workspaces.first { $0.id == id }
  }

  func workspace(of project: String) -> Components.Schemas.WorkspaceDto? {
    workspaces.first { $0.projects.contains { $0.id == project } }
  }

  /// 창이 보는 프로젝트가 든 워크스페이스거나, 창이 보는 워크스페이스예요.
  func workspace(at place: WindowPlace) -> Components.Schemas.WorkspaceDto? {
    place.project.map(workspace(of:)) ?? workspace(place.workspace)
  }

  func organization(of workspace: String) -> DirectoryOrganization? {
    organizations.first { $0.workspaces.contains { $0.id == workspace } }
  }

  /// 보관했고 내가 되살릴 수 있는 프로젝트인지예요.
  func isArchived(_ project: String?) -> Bool {
    workspaces.lazy.flatMap(\.archived).contains { $0.id == project }
  }
}

extension Components.Schemas.WorkspaceDto {
  /// 이 워크스페이스에 없는 프로젝트면 없어요.
  func project(_ id: String) -> Components.Schemas.ProjectDto? {
    projects.first { $0.id == id }
  }
}

extension Components.Schemas.ProjectDto {
  /// 내가 시킨 일을 하는 Mac의 이름과 그 Mac이 지금 어떤지예요.
  var macStatus: String {
    myMac?.value1.status ?? (mac == nil ? "연결한 Mac이 없어요" : "내 Mac을 연결하지 않았어요")
  }

  /// 내가 시킨 일을 할 Mac이 없거나 꺼져 있거나, 켜져 있어도 일을 하거나 맵을 보내지 못하는 까닭이에요.
  var problem: String? {
    guard let mac = myMac?.value1, mac.online, mac.problem == nil else { return macStatus }
    return nil
  }
}

extension Components.Schemas.ProjectMacDto {
  /// Mac의 이름과 그 Mac이 지금 어떤지예요.
  var status: String {
    "\(name) · \(online ? problem ?? "Nod가 켜져 있어요" : "Nod가 꺼져 있어요")"
  }
}
