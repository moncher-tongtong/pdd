/// 다른 프로젝트나 워크스페이스로 가려고 띄우는 시트예요. 하나를 띄운 채 다른 것을 고르면 바뀌어요.
enum PlaceSheet: Hashable, Identifiable {
  /// 사이드바가 없는 배치에서 갈 곳을 골라요.
  case places
  /// 이 창의 워크스페이스를 둘러봐요.
  case browser
  case newWorkspace(DirectoryOrganization)
  case newOrganization
  case inviteCode
  #if os(macOS)
  /// 고른 폴더를 이 창의 워크스페이스에 새 프로젝트로 이어요.
  case link(AppFolder)
  #endif

  var id: Self {
    self
  }
}
