import PDDServerApi

/// 프로젝트를 열기 전에 들어갈 곳을 만들거나 찾으려고 띄우는 시트예요.
enum EntrySheet: Hashable, Identifiable {
  case newOrganization
  case inviteCode
  case browser(Components.Schemas.WorkspaceDto)

  var id: Self {
    self
  }
}
