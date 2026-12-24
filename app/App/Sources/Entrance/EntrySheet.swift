import PDDServerApi

/// 프로젝트를 열기 전에 들어갈 곳을 만들거나 찾고, 설정을 바꾸려고 띄우는 시트예요.
enum EntrySheet: Hashable, Identifiable {
  case newOrganization
  case inviteCode
  case browser(Components.Schemas.WorkspaceDto)
  /// 설정을 연 워크스페이스의 id예요.
  case settings(String)
  #if os(macOS)
  /// 고른 폴더를 이 워크스페이스의 새 프로젝트로 이어요.
  case link(AppFolder, Components.Schemas.WorkspaceDto)
  #endif

  var id: Self {
    self
  }
}
