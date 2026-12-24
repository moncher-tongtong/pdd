import PDDServerApi

/// 다른 프로젝트나 워크스페이스로 가려고 띄우는 시트예요. 하나를 띄운 채 다른 것을 고르면 바뀌어요.
enum PlaceSheet: Identifiable {
  /// 사이드바가 없는 배치에서 갈 곳을 골라요.
  case places
  /// 이 창의 워크스페이스를 둘러봐요.
  case browser
  /// 아직 들어간 프로젝트가 없는 다른 워크스페이스를 둘러봐요.
  case otherBrowser(Components.Schemas.WorkspaceDto, KnownWorkspaces)
  case inviteCode

  var id: String {
    switch self {
    case .places: "places"
    case .browser: "browser"
    case .otherBrowser(let workspace, _): "browser \(workspace.id)"
    case .inviteCode: "inviteCode"
    }
  }
}
