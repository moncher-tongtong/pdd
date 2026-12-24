#if os(macOS)
import PDDServerApi

/// 고른 폴더를 무엇에 이을지예요.
enum LinkTarget {
  /// 이 워크스페이스에 새 프로젝트를 만들어요.
  case new(Components.Schemas.WorkspaceDto)
  case existing(Components.Schemas.ProjectDto)
}
#endif
